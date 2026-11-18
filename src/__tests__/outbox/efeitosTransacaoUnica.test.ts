/**
 * Issue #57 (propostas 2 e 4) e bordas do desfazer/CAS:
 * - descartar/corrigir numa transação única do banco `sal-campo` (item + efeito
 *   otimista andam juntos: a falha reverte tudo);
 * - faxina de `_pendentes` órfãos (item que não existe mais na fila);
 * - rollback do desfazer não reaplica efeito de item `falhou` (borda 2);
 * - `tentarDeNovo` passa o payload lido ao CAS (borda 3).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from '../helpers/bancoLocalDeTeste';
import { bancoLocal, escopoDe, gravarPacote, lerLinha, type BancoLocal } from '@/lib/bancoLocal';
import { ArmazemDexiePreguicoso } from '@/lib/outbox/armazemDexie';
import { ArmazemMemoria } from '@/lib/outbox/armazemMemoria';
import { bancoLocalPorEscopo, tabelasOutboxDe } from '@/lib/outbox/bancoLocalSalCampo';
import { ligarBancoLocal } from '@/lib/outbox/ligar';
import { criarBancoLocalFalso } from '@/lib/outbox/otimista';
import { ErroPermanente } from '@/lib/outbox/erros';
import type { Executor } from '@/lib/outbox/tipos';
import type { PayloadMorte } from '@/lib/outbox/executores/rebanho';
import { montarOutboxDeTeste } from './outboxDeTeste';

const ESCOPO = escopoDe(FAZENDA_A, ADMIN_A);
const LOTE = `${FAZENDA_A}:lote-1`;
const MILHO = `${FAZENDA_A}:milho`;

function morte(quantidade: number): PayloadMorte {
  return {
    farm_id: FAZENDA_A,
    input: { lot_id: LOTE, quantity: quantidade, death_date: '2026-11-17', cause: 'doenca' } as PayloadMorte['input'],
    registered_by: ADMIN_A,
    registered_by_name: 'Admin',
  };
}

const animais = async () => (await lerLinha('lots', ESCOPO, LOTE))?.animal_count;

let db: BancoLocal;
let desligar: () => void = () => {};

function montar() {
  const montado = montarOutboxDeTeste({
    armazem: new ArmazemDexiePreguicoso(() => tabelasOutboxDe(bancoLocal())),
    bancoLocal: bancoLocalPorEscopo,
  });
  desligar = ligarBancoLocal(montado.outbox);
  montado.ambiente.internet = false;
  return montado;
}

beforeEach(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  db = usarBancoLocalDeTeste();
  await gravarPacote(
    criarPacoteFalso({
      farmId: FAZENDA_A,
      userId: ADMIN_A,
      conjuntos: {
        supplement_ingredients: [
          { id: MILHO, farm_id: FAZENDA_A, name: 'Milho', unit: 'kg', unit_cost: 1, current_stock: 1000, min_stock: 0 },
        ],
      },
    }),
    { farmId: FAZENDA_A, userId: ADMIN_A },
  );
});

afterEach(() => {
  desligar();
  desligar = () => {};
  vi.restoreAllMocks();
});

describe('transação única (issue #57, proposta 2)', () => {
  it('descartar: o desfazer falha E a recriação do item também falharia -> nada some (a transação reverte tudo)', async () => {
    const { outbox } = montar();
    const item = await outbox.enfileirar('morte', morte(3), { farmId: FAZENDA_A, usuarioId: ADMIN_A });
    expect(await animais()).toBe(37);

    // Simula o pior caso: o desfazer do efeito falha e o armazém também não aceitaria recriar o item.
    vi.spyOn(db.lots, 'put').mockRejectedValue(new Error('cota excedida'));
    vi.spyOn(db.outbox, 'add').mockRejectedValue(new Error('cota excedida'));

    await expect(outbox.descartar(item.id)).rejects.toThrow(/Não foi possível desfazer/);
    vi.restoreAllMocks();

    expect(await db.outbox.count()).toBe(1);
    expect(await animais()).toBe(37);
    expect(((await lerLinha('lots', ESCOPO, LOTE)) as unknown as { _pendentes?: string[] })._pendentes).toEqual([item.id]);
  });

  it('descartar: caminho feliz remove o item e devolve as cabeças na mesma operação', async () => {
    const { outbox } = montar();
    const item = await outbox.enfileirar('morte', morte(3), { farmId: FAZENDA_A, usuarioId: ADMIN_A });
    await outbox.descartar(item.id);
    expect(await db.outbox.count()).toBe(0);
    expect(await animais()).toBe(40);
  });

  it('corrigir: o desfazer falha E o armazém não consegue devolver o item -> payload e efeito antigos continuam (reverte tudo)', async () => {
    const { outbox } = montar();
    const item = await outbox.enfileirar('morte', morte(3), { farmId: FAZENDA_A, usuarioId: ADMIN_A });

    vi.spyOn(db.lots, 'put').mockRejectedValue(new Error('cota excedida'));
    const putReal = db.outbox.put.bind(db.outbox);
    let chamadas = 0;
    vi.spyOn(db.outbox, 'put').mockImplementation(((...args: Parameters<typeof putReal>) => {
      chamadas += 1;
      return chamadas === 1 ? putReal(...args) : Promise.reject(new Error('cota excedida'));
    }) as typeof db.outbox.put);

    await expect(outbox.corrigir(item.id, morte(5))).rejects.toThrow(/Nada foi alterado/);
    vi.restoreAllMocks();

    const guardado = await db.outbox.get(item.id);
    expect((guardado?.payload as PayloadMorte).input.quantity).toBe(3);
    expect(await animais()).toBe(37);
  });

  it('corrigir: o desfazer passa mas aplicar o efeito novo falha -> a linha do lote e o payload voltam ao que eram', async () => {
    const { outbox } = montar();
    const item = await outbox.enfileirar('morte', morte(3), { farmId: FAZENDA_A, usuarioId: ADMIN_A });
    const putReal = db.lots.put.bind(db.lots);
    let n = 0;
    vi.spyOn(db.lots, 'put').mockImplementation(((...a: Parameters<typeof putReal>) => {
      n += 1;
      return n === 1 ? putReal(...a) : Promise.reject(new Error('cota excedida'));
    }) as typeof db.lots.put);
    await expect(outbox.corrigir(item.id, morte(5))).rejects.toThrow(/Nada foi alterado/);
    vi.restoreAllMocks();
    expect(await animais()).toBe(37);
    expect(((await db.outbox.get(item.id))?.payload as PayloadMorte).input.quantity).toBe(3);
  });

  it('corrigir: caminho feliz troca payload e efeito juntos', async () => {
    const { outbox } = montar();
    const item = await outbox.enfileirar('morte', morte(3), { farmId: FAZENDA_A, usuarioId: ADMIN_A });
    await outbox.corrigir(item.id, morte(5));
    expect(((await db.outbox.get(item.id))?.payload as PayloadMorte).input.quantity).toBe(5);
    expect(await animais()).toBe(35);
  });
});

describe('faxina de _pendentes órfãos (issue #57, proposta 4)', () => {
  it('pacote sem o conjunto: marca de item que não existe mais é limpa (o valor não é mexido)', async () => {
    montar();
    // Marca que sobrou de uma versão antiga (queda entre "remover o item" e "desfazer o efeito").
    await db.supplement_ingredients.put({
      id: MILHO,
      escopo: ESCOPO,
      farm_id: FAZENDA_A,
      name: 'Milho',
      unit: 'kg',
      unit_cost: 1,
      current_stock: 900,
      min_stock: 0,
      _pendentes: ['item-que-sumiu'],
      _aplicado: { 'item-que-sumiu': -100 },
    } as never);
    // Pacote sem estoque (servidor na 0040): as linhas ficam como estavam; o lote vem do servidor.
    const pacote = criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A });
    delete (pacote as unknown as Record<string, unknown>).supplement_ingredients;
    await gravarPacote(pacote, { farmId: FAZENDA_A, userId: ADMIN_A });

    const insumo = (await lerLinha('supplement_ingredients', ESCOPO, MILHO)) as unknown as {
      current_stock: number;
      _pendentes?: string[];
      _aplicado?: unknown;
    };
    // O item pode ter sido enviado (o servidor fez a baixa) ou descartado: a linha não diz, o saldo fica.
    expect(insumo.current_stock).toBe(900);
    expect(insumo._pendentes ?? []).toEqual([]);
    expect(insumo._aplicado).toBeUndefined();
  });

  it('não mexe em marca de item que ainda está na fila', async () => {
    const { outbox } = montar();
    const item = await outbox.enfileirar('morte', morte(3), { farmId: FAZENDA_A, usuarioId: ADMIN_A });
    await db.supplement_ingredients.update([ESCOPO, MILHO], {
      current_stock: 900,
      _pendentes: [item.id],
      _aplicado: { [item.id]: -100 },
    } as never);
    const pacote = criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A });
    delete (pacote as unknown as Record<string, unknown>).supplement_ingredients;
    await gravarPacote(pacote, { farmId: FAZENDA_A, userId: ADMIN_A });
    const insumo = (await lerLinha('supplement_ingredients', ESCOPO, MILHO)) as unknown as { current_stock: number };
    const insumoVivo = (await lerLinha('supplement_ingredients', ESCOPO, MILHO)) as unknown as { _pendentes?: string[]; _aplicado?: Record<string, number> };
    expect(insumoVivo._pendentes).toEqual([item.id]);
    expect(insumoVivo._aplicado).toEqual({ [item.id]: -100 });
    expect(insumo.current_stock).toBe(900);
    expect(await animais()).toBe(37);
  });
});

// ─── Bordas 2 e 3 (núcleo em memória) ──────────────────────────────────────

/** Executor de teste com dois efeitos (cabeças + pasto) e correção livre. */
function executorDuplo(falhar: { valor: boolean }): Executor<{ lote: string; qtd: number }> {
  return {
    tipo: 'morte',
    rotulo: 'Duplo',
    descrever: (p) => `${p.qtd}`,
    async executar() {
      if (falhar.valor) throw new ErroPermanente('recusado', 'X');
    },
    entidadesUsadas: (p) => [p.lote],
    efeitos: (p) => [
      { tipo: 'pasto_abastecido', pastoId: 'pasto-1', data: '2026-11-17' },
      { tipo: 'animais_lote', loteId: p.lote, delta: -p.qtd },
    ],
    validarCorrecao: (p) => (p.qtd > 0 ? null : 'Informe a quantidade.'),
  };
}

describe('borda 2: rollback do desfazer não reaplica efeito de item que não será enviado', () => {
  it('corrigir item `falhou` com desfazer falhando: o lote não volta a descontar', async () => {
    const falhar = { valor: true };
    const banco = criarBancoLocalFalso({ lots: [{ id: 'L1', animal_count: 50 }] });
    const { outbox, ambiente } = montarOutboxDeTeste({ bancoLocal: banco, executores: [executorDuplo(falhar) as unknown as Executor] });
    ambiente.internet = false;
    const item = await outbox.enfileirar('morte', { lote: 'L1', qtd: 4 });
    ambiente.internet = true;
    await outbox.processarAgora();
    expect((await outbox.listarPendencias())[0]).toMatchObject({ estado: 'falhou' });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 50 });

    // O desfazer do pasto falha (remover da tabela rejeita): o rollback NÃO pode reaplicar o efeito do item falho.
    const remover = banco.remover.bind(banco);
    banco.remover = async () => {
      throw new Error('idb bloqueado');
    };
    await expect(outbox.corrigir(item.id, { lote: 'L1', qtd: 2 })).rejects.toThrow(/Não foi possível desfazer/);
    banco.remover = remover;

    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 50 });
    expect(banco.linha('lots', 'L1')?._pendentes ?? []).toEqual([]);
    expect((await outbox.listarPendencias())[0]).toMatchObject({ estado: 'falhou' });
  });

  it('descartar item `falhou` com desfazer falhando: o lote não volta a descontar', async () => {
    const falhar = { valor: true };
    const banco = criarBancoLocalFalso({ lots: [{ id: 'L1', animal_count: 50 }] });
    const { outbox, ambiente } = montarOutboxDeTeste({ bancoLocal: banco, executores: [executorDuplo(falhar) as unknown as Executor] });
    ambiente.internet = false;
    const item = await outbox.enfileirar('morte', { lote: 'L1', qtd: 4 });
    ambiente.internet = true;
    await outbox.processarAgora();

    banco.remover = async () => {
      throw new Error('idb bloqueado');
    };
    await expect(outbox.descartar(item.id)).rejects.toThrow();
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 50 });
    expect(banco.linha('lots', 'L1')?._pendentes ?? []).toEqual([]);
  });
});

describe('borda 3: tentarDeNovo confere o payload lido (CAS)', () => {
  class ArmazemComGancho extends ArmazemMemoria {
    gancho: (() => Promise<void>) | null = null;
    async obter(id: string) {
      const lido = await super.obter(id);
      const g = this.gancho;
      if (g) {
        this.gancho = null;
        await g();
      }
      return lido;
    }
  }

  it('outra aba corrige o item entre a leitura e o CAS: não reaplica o efeito do payload velho', async () => {
    const falhar = { valor: true };
    const armazem = new ArmazemComGancho();
    const banco = criarBancoLocalFalso({ lots: [{ id: 'L1', animal_count: 50 }] });
    const { outbox, ambiente } = montarOutboxDeTeste({
      armazem,
      bancoLocal: banco,
      executores: [executorDuplo(falhar) as unknown as Executor],
    });
    ambiente.internet = false;
    const item = await outbox.enfileirar('morte', { lote: 'L1', qtd: 4 });
    ambiente.internet = true;
    await outbox.processarAgora();
    ambiente.internet = false;
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 50 });

    // Outra aba troca o payload (qtd 4 -> 1) logo depois de a nossa ler o item.
    armazem.gancho = async () => {
      await armazem.atualizarSeNaoEnviando(item.id, { payload: { lote: 'L1', qtd: 1 } });
    };
    await outbox.tentarDeNovo(item.id);

    // Nunca o efeito do payload velho (−4): ou nada (CAS recusou), ou o do novo (−1).
    const contagem = banco.linha('lots', 'L1')?.animal_count;
    expect([50, 49]).toContain(contagem);
  });
});
