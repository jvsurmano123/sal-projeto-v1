/**
 * Issue #36 no caminho REAL do app (fila e efeitos no mesmo banco Dexie, transação
 * única): raiz `lote_criar` recusada + transferência dependente que já somou cabeças
 * no lote de destino. `descartar`, `corrigir` e `tentarDeNovo` com dependentes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from '../helpers/bancoLocalDeTeste';
import { bancoLocal, escopoDe, gravarPacote, lerLinha, type BancoLocal } from '@/lib/bancoLocal';
import { ArmazemDexiePreguicoso } from '@/lib/outbox/armazemDexie';
import { bancoLocalPorEscopo, tabelasOutboxDe } from '@/lib/outbox/bancoLocalSalCampo';
import { ligarBancoLocal } from '@/lib/outbox/ligar';
import { montarOutboxDeTeste, simularSupabase } from './outboxDeTeste';

const ESCOPO = escopoDe(FAZENDA_A, ADMIN_A);
const DESTINO = `${FAZENDA_A}:lote-2`; // 25 cabeças no pacote
const LOTE_NOVO = { id: 'lote-novo', farm_id: FAZENDA_A, name: 'Novo', pasture_id: `${FAZENDA_A}:pasto-1`, animal_count: 30 };
const ERRO_PASTO = { code: '23505', message: 'duplicate key value violates unique constraint "lots_um_ativo_por_pasto"' };
const TRANSFERENCIA = {
  farm_id: FAZENDA_A,
  lote_origem_id: 'lote-novo',
  quantidade_total: 10,
  tipo: 'parcial',
  destinos: [{ pasture_destino_id: 'p2', lote_destino_id: DESTINO, quantidade: 10 }],
} as never;
const OPCOES = { farmId: FAZENDA_A, usuarioId: ADMIN_A };

const destino = async () => (await lerLinha('lots', ESCOPO, DESTINO))?.animal_count;

let db: BancoLocal;
let desligar: () => void = () => {};
const aceitar = { valor: false };

async function cenario() {
  simularSupabase((alvo) => (alvo === 'lots' && !aceitar.valor ? ERRO_PASTO : null));
  const montado = montarOutboxDeTeste({
    armazem: new ArmazemDexiePreguicoso(() => tabelasOutboxDe(bancoLocal())),
    bancoLocal: bancoLocalPorEscopo,
  });
  desligar = ligarBancoLocal(montado.outbox);
  montado.ambiente.internet = false;
  const raiz = await montado.outbox.enfileirar('lote_criar', { lote: LOTE_NOVO }, OPCOES);
  const transf = await montado.outbox.enfileirar('transferencia', TRANSFERENCIA, OPCOES);
  return { ...montado, raiz, transf };
}

async function raizFalha(c: Awaited<ReturnType<typeof cenario>>) {
  c.ambiente.internet = true;
  await c.outbox.processarAgora();
  c.ambiente.internet = false;
}

beforeEach(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  aceitar.valor = false;
  db = usarBancoLocalDeTeste();
  await gravarPacote(criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A }), { farmId: FAZENDA_A, userId: ADMIN_A });
});

afterEach(() => {
  desligar();
  desligar = () => {};
  vi.restoreAllMocks();
});

describe('dependentes de item falho (transação única do Dexie)', () => {
  it('raiz recusada: o destino volta ao valor do servidor e o dependente fica bloqueado, sem contar', async () => {
    const c = await cenario();
    expect(await destino()).toBe(35);
    await raizFalha(c);
    expect(await destino()).toBe(25);
    const pend = await c.outbox.listarPendencias();
    expect(pend.find((p) => p.id === c.transf.id)).toMatchObject({ estado: 'pendente', bloqueadoPor: c.raiz.id });
  });

  it('tentarDeNovo na raiz: o efeito do dependente volta uma vez só', async () => {
    const c = await cenario();
    await raizFalha(c);
    aceitar.valor = true;
    await c.outbox.tentarDeNovo(c.raiz.id);
    expect(await destino()).toBe(35);
    expect(((await lerLinha('lots', ESCOPO, DESTINO)) as unknown as { _pendentes: string[] })._pendentes).toEqual([c.transf.id]);
    await c.outbox.tentarDeNovo(c.raiz.id); // idempotente
    expect(await destino()).toBe(35);
  });

  it('tentarDeNovo: se reaplicar o efeito falhar, o item NÃO vira pendente (a transação reverte o CAS)', async () => {
    const c = await cenario();
    await raizFalha(c);
    vi.spyOn(db.lots, 'put').mockRejectedValue(new Error('cota excedida'));
    await expect(c.outbox.tentarDeNovo(c.raiz.id)).rejects.toThrow();
    vi.restoreAllMocks();
    expect((await db.outbox.get(c.raiz.id))?.estado).toBe('falhou');
    expect(await destino()).toBe(25);
  });

  it('tentarDeNovo: raiz que já foi enviada por outra aba (item sumiu) não reaplica nada', async () => {
    const c = await cenario();
    await raizFalha(c);
    // Outra aba envia e remove a raiz logo DEPOIS de a nossa lê-la (a leitura ainda a vê `falhou`).
    const lida = await db.outbox.get(c.raiz.id);
    await db.outbox.delete(c.raiz.id);
    vi.spyOn(db.outbox, 'get').mockResolvedValueOnce(lida);
    await c.outbox.tentarDeNovo(c.raiz.id);
    expect(await destino()).toBe(25);
  });

  it('estado lido velho (pendente) mas a raiz já falhou: o efeito volta mesmo assim', async () => {
    const c = await cenario();
    await raizFalha(c);
    const real = (await db.outbox.get(c.raiz.id))!;
    // A leitura de fora da transação ainda vê o item `pendente` (outra aba acabou de o falhar).
    vi.spyOn(db.outbox, 'get').mockResolvedValueOnce({ ...real, estado: 'pendente' });
    aceitar.valor = true;
    await c.outbox.tentarDeNovo(c.raiz.id);
    expect(await destino()).toBe(35);
  });

  it('efeitosPendentes: incluirBloqueados traz o do dependente parado; o padrão não', async () => {
    const c = await cenario();
    await raizFalha(c);
    expect(await c.outbox.efeitosPendentes()).toEqual([]);
    const com = await c.outbox.efeitosPendentes({ incluirBloqueados: true });
    expect(com.map((e) => e.itemId)).toEqual([c.transf.id, c.transf.id]);
    expect((await c.outbox.efeitosPendentes({ incluirFalhos: true })).length).toBeGreaterThan(com.length - 1);
  });

  it('corrigir a raiz: o dependente volta a contar', async () => {
    const c = await cenario();
    await raizFalha(c);
    await c.outbox.corrigir(c.raiz.id, { lote: { ...LOTE_NOVO, pasture_id: `${FAZENDA_A}:pasto-9` } });
    expect(await destino()).toBe(35);
    expect((await c.outbox.listarPendencias()).every((p) => !p.bloqueadoPor && p.estado === 'pendente')).toBe(true);
  });

  it('descartar a raiz (falha) leva o dependente junto e não desconta de novo', async () => {
    const c = await cenario();
    await raizFalha(c);
    await c.outbox.descartar(c.raiz.id);
    expect(await db.outbox.count()).toBe(0);
    expect(await destino()).toBe(25);
  });

  it('descartar com os dois itens ativos: se o desfazer falha, a transação reverte e nada some', async () => {
    const c = await cenario();
    vi.spyOn(db.lots, 'put').mockRejectedValue(new Error('cota excedida'));
    await expect(c.outbox.descartar(c.raiz.id)).rejects.toThrow(/Não foi possível desfazer/);
    vi.restoreAllMocks();
    expect(await db.outbox.count()).toBe(2);
    expect(await destino()).toBe(35);
  });
});
