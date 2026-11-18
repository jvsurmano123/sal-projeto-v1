/**
 * #35 — morte lançada offline: desconta as cabeças do lote na hora, o pacote não
 * desconta de novo e descartar a morte pendente devolve as cabeças (sem RPC).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mockSupabase } from '../setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from '../helpers/bancoLocalDeTeste';
import { bancoLocal, escopoDe, gravarPacote, lerLinha } from '@/lib/bancoLocal';
import { ArmazemDexiePreguicoso } from '@/lib/outbox/armazemDexie';
import { bancoLocalPorEscopo, tabelasOutboxDe } from '@/lib/outbox/bancoLocalSalCampo';
import { ligarBancoLocal } from '@/lib/outbox/ligar';
import type { Outbox } from '@/lib/outbox/processador';
import { montarOutboxDeTeste } from './outboxDeTeste';

const atual = vi.hoisted(() => ({ outbox: null as unknown as Outbox }));
vi.mock('@/lib/outbox', () => ({
  enfileirar: (...a: Parameters<Outbox['enfileirar']>) => atual.outbox.enfileirar(...a),
  listarPendencias: () => atual.outbox.listarPendencias(),
  descartar: (id: string) => atual.outbox.descartar(id),
  assinarPendencias: () => () => {},
}));

import type { DeathInput } from '@/types';
import { mortalityService } from '@/features/mortality/services/mortalityService';

const ESCOPO = escopoDe(FAZENDA_A, ADMIN_A);
const LOTE = `${FAZENDA_A}:lote-1`;

const animais = async () => (await lerLinha('lots', ESCOPO, LOTE))?.animal_count;
let desligar: () => void = () => {};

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
  m.ambiente.internet = false;
  desligar = ligarBancoLocal(m.outbox);
  definirOnline(false);
});

afterEach(() => {
  desligar();
  definirOnline(true);
});

const entrada: DeathInput = { lot_id: LOTE, quantity: 3, death_date: '2026-11-10', cause: 'doenca', idempotency_key: 'chave-morte-1' };

describe('morte offline: efeito no lote', () => {
  it('desconta na hora, o pacote reaplica uma vez só e descartar devolve as cabeças sem RPC', async () => {
    mockSupabase.rpc.mockClear();
    expect(await animais()).toBe(40);
    await mortalityService.registerDeath(FAZENDA_A, entrada, ADMIN_A, 'U', { loteNome: 'Lote Recria' });
    expect(await animais()).toBe(37);

    // Pacote novo (servidor ainda sem a morte): reaplica UMA vez
    await gravarPacote(criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A }), { farmId: FAZENDA_A, userId: ADMIN_A });
    expect(await animais()).toBe(37);

    const r = await mortalityService.revertDeath('chave-morte-1');
    expect(r).toMatchObject({ success: true, cancelado: true });
    expect(await animais()).toBe(40);
    expect(await atual.outbox.listarPendencias()).toHaveLength(0);
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });
});
