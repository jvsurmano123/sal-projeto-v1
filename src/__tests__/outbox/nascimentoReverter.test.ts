/**
 * Reverter nascimento offline: o efeito otimista desconta as cabeças do lote
 * (como `reverter_nascimento` no servidor), o pacote de campo não desconta de
 * novo, descartar devolve, e sem o nascimento no banco local nada é enfileirado.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mockSupabase } from '../setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from '../helpers/bancoLocalDeTeste';
import { bancoLocal, escopoDe, gravarPacote, lerLinha } from '@/lib/bancoLocal';
import { ArmazemDexiePreguicoso } from '@/lib/outbox/armazemDexie';
import { bancoLocalPorEscopo, tabelasOutboxDe } from '@/lib/outbox/bancoLocalSalCampo';
import { ligarBancoLocal } from '@/lib/outbox/ligar';
import { executoresRebanho, type PayloadNascimentoReverter } from '@/lib/outbox/executores/rebanho';
import type { Outbox } from '@/lib/outbox/processador';
import { montarOutboxDeTeste, simularSupabase } from './outboxDeTeste';

const atual = vi.hoisted(() => ({ outbox: null as unknown as Outbox }));
vi.mock('@/lib/outbox', () => ({
  enfileirar: (...a: Parameters<Outbox['enfileirar']>) => atual.outbox.enfileirar(...a),
  listarPendencias: () => atual.outbox.listarPendencias(),
  descartar: (id: string) => atual.outbox.descartar(id),
  assinarPendencias: () => () => {},
}));

import {
  birthService,
  reversoesDeNascimentoPendentes,
  MENSAGEM_REVERSAO_LOTE_ARQUIVADO,
  MENSAGEM_REVERSAO_QUANTIDADE_INSUFICIENTE,
  MENSAGEM_REVERSAO_SEM_REGISTRO_LOCAL,
} from '@/features/herd/services/birthService';

const ESCOPO = escopoDe(FAZENDA_A, ADMIN_A);
const LOTE = `${FAZENDA_A}:lote-1`;
const NASC = `${FAZENDA_A}:nasc-1`;

const animais = async () => (await lerLinha('lots', ESCOPO, LOTE))?.animal_count;
let desligar: () => void = () => {};
let ambienteDeTeste: ReturnType<typeof montarOutboxDeTeste>['ambiente'];

function definirOnline(v: boolean) {
  Object.defineProperty(navigator, 'onLine', { get: () => v, configurable: true });
}

beforeEach(async () => {
  usarBancoLocalDeTeste();
  await gravarPacote(criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A }), { farmId: FAZENDA_A, userId: ADMIN_A });
  const m = montarOutboxDeTeste({
    armazem: new ArmazemDexiePreguicoso(() => tabelasOutboxDe(bancoLocal())),
    bancoLocal: bancoLocalPorEscopo,
  });
  atual.outbox = m.outbox;
  ambienteDeTeste = m.ambiente;
  m.ambiente.internet = false;
  desligar = ligarBancoLocal(m.outbox);
  definirOnline(false);
});

afterEach(() => {
  desligar();
  definirOnline(true);
});

describe('executor nascimento_reverter: efeito', () => {
  const e = executoresRebanho.find((x) => x.tipo === 'nascimento_reverter')!;

  it('desconta quantity do lote e descreve com quantidade, pasto e lote', () => {
    const p: PayloadNascimentoReverter = { birth_id: 'b', lot_id: 'L', quantity: 3, pasto_nome: 'Baixada', lote_nome: 'Recria' };
    expect(e.efeitos?.(p)).toEqual([{ tipo: 'animais_lote', loteId: 'L', delta: -3 }]);
    expect(e.entidadesUsadas?.(p)).toEqual(['L']);
    expect(e.descrever(p)).toBe('Desfazer nascimento de 3 bezerros · Baixada · Recria');
  });

  it('item antigo (sem lot_id/quantity) segue sem efeito', () => {
    const antigo = { birth_id: 'b', farm_id: 'f' };
    expect(e.efeitos?.(antigo)).toEqual([]);
    expect(e.descrever(antigo)).toBe('Desfazer nascimento');
  });
});

describe('birthService.revert offline', () => {
  it('desconta do lote na hora, esconde o registro e o pacote não desconta de novo', async () => {
    expect(await animais()).toBe(40);
    const r = await birthService.revert(FAZENDA_A, NASC, ESCOPO, ADMIN_A);
    expect(r).toEqual({ offline: true, cancelado: false });

    const [item] = await atual.outbox.listarPendencias();
    expect(item.payload).toMatchObject({
      birth_id: NASC, lot_id: LOTE, quantity: 2, lote_nome: 'Lote Recria', pasto_nome: 'Pasto 1',
    });
    expect(await animais()).toBe(38);
    expect((await reversoesDeNascimentoPendentes()).has(NASC)).toBe(true);

    // Pacote novo (servidor ainda com 40): reaplica UMA vez
    await gravarPacote(criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A }), { farmId: FAZENDA_A, userId: ADMIN_A });
    expect(await animais()).toBe(38);
  });

  it('descartar a reversão devolve as cabeças e o registro volta à lista', async () => {
    await birthService.revert(FAZENDA_A, NASC, ESCOPO, ADMIN_A);
    const [item] = await atual.outbox.listarPendencias();
    await atual.outbox.descartar(item.id);

    expect(await animais()).toBe(40);
    expect((await reversoesDeNascimentoPendentes()).size).toBe(0);
  });

  it('nascimento fora do banco local: recusa e nada vai para a outbox', async () => {
    await expect(birthService.revert(FAZENDA_A, 'nao-existe', ESCOPO, ADMIN_A)).rejects.toThrow(
      MENSAGEM_REVERSAO_SEM_REGISTRO_LOCAL,
    );
    await expect(birthService.revert(FAZENDA_A, NASC, null)).rejects.toThrow(
      'Precisa de conexão para reverter um nascimento que não está neste aparelho',
    );
    expect(await atual.outbox.listarPendencias()).toHaveLength(0);
    expect(await animais()).toBe(40);
  });
  it('lote arquivado: recusa e nada vai para a outbox', async () => {
    await bancoLocal().lots.update([ESCOPO, LOTE], { arquivado_em: '2026-11-01T00:00:00Z' });
    await expect(birthService.revert(FAZENDA_A, NASC, ESCOPO, ADMIN_A)).rejects.toThrow(MENSAGEM_REVERSAO_LOTE_ARQUIVADO);
    expect(await atual.outbox.listarPendencias()).toHaveLength(0);
    expect(await animais()).toBe(40);
  });

  it('contagem ficaria negativa (QUANTIDADE_INSUFICIENTE): recusa e não enfileira', async () => {
    await bancoLocal().lots.update([ESCOPO, LOTE], { animal_count: 1 });
    await expect(birthService.revert(FAZENDA_A, NASC, ESCOPO, ADMIN_A)).rejects.toThrow(
      MENSAGEM_REVERSAO_QUANTIDADE_INSUFICIENTE,
    );
    expect(await atual.outbox.listarPendencias()).toHaveLength(0);
    expect(await animais()).toBe(1);
  });

  it('reversão que falhou deixa de esconder o nascimento (reversoesDeNascimentoPendentes ignora falhou)', async () => {
    simularSupabase();
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'PERMISSAO_NEGADA', message: 'Sem permissão.' },
      error: null,
    });
    await birthService.revert(FAZENDA_A, NASC, ESCOPO, ADMIN_A);
    expect((await reversoesDeNascimentoPendentes()).has(NASC)).toBe(true);
    ambienteDeTeste.internet = true;
    await atual.outbox.processarAgora();
    expect((await atual.outbox.listarPendencias())[0]).toMatchObject({ estado: 'falhou' });
    expect((await reversoesDeNascimentoPendentes()).size).toBe(0);
  });
});
