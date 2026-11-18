/**
 * #37 — marca "Reversão pendente" na linha do lote enquanto existir um item
 * `nascimento_reverter` ainda não enviado (e sem problema) para ele.
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';
import { gravarPacote } from '@/lib/bancoLocal';
import { _reiniciarPacoteDeCampoParaTeste } from '@/lib/pacoteDeCampo';
import { HerdPage } from '@/features/herd/components/HerdPage';
import { lotesComReversaoDeNascimentoPendente } from '@/features/herd/services/birthService';
import type { Profile } from '@/types';

vi.mock('@/lib/outbox', () => import('./outbox/outboxFalsa'));
import { itensDaOutbox, limparOutboxFalsa, enfileirar } from './outbox/outboxFalsa';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

const perfil: Profile = { id: ADMIN_A, farm_id: FAZENDA_A, role: 'admin', full_name: 'Usuário Logado', created_at: '2026-11-10T12:00:00Z' };
const LOTE = `${FAZENDA_A}:lote-1`;

async function enfileirarReversao(lotId: string | undefined = LOTE) {
  await enfileirar('nascimento_reverter', { birth_id: 'n1', farm_id: FAZENDA_A, lot_id: lotId, quantity: 2 }, { id: 'rev-1', farmId: FAZENDA_A });
}

beforeEach(async () => {
  usarBancoLocalDeTeste();
  limparOutboxFalsa();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-10T12:00:00Z'));
  Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true });
  _reiniciarPacoteDeCampoParaTeste();
  const p = criarPacoteFalso({ geradoEm: '2026-11-10T12:00:00Z' });
  await gravarPacote(p, { farmId: p.farm_id, userId: p.user_id });
});
afterEach(() => { vi.useRealTimers(); });

describe('lotesComReversaoDeNascimentoPendente', () => {
  it('lista o lote do item pendente; item que falhou ou sem lot_id (antigo) não conta', async () => {
    expect((await lotesComReversaoDeNascimentoPendente()).size).toBe(0);
    await enfileirarReversao();
    expect([...(await lotesComReversaoDeNascimentoPendente())]).toEqual([LOTE]);
    itensDaOutbox[0].estado = 'falhou';
    expect((await lotesComReversaoDeNascimentoPendente()).size).toBe(0);
    itensDaOutbox[0].estado = 'pendente';
    (itensDaOutbox[0].payload as { lot_id?: string }).lot_id = undefined;
    expect((await lotesComReversaoDeNascimentoPendente()).size).toBe(0);
  });
});

describe('Rebanho: linha do lote', () => {
  it('mostra "Reversão pendente" só no lote com reversão na outbox', async () => {
    await enfileirarReversao();
    render(<HerdPage profile={perfil} />);
    const linhaA = (await screen.findAllByText('Lote Recria')).map((e) => e.closest('tr')).find(Boolean)!;
    await waitFor(() => expect(within(linhaA).getByText('Reversão pendente')).toBeInTheDocument());
    const linhaB = screen.getAllByText('Lote Engorda').map((e) => e.closest('tr')).find(Boolean)!;
    expect(within(linhaB).queryByText('Reversão pendente')).toBeNull();
  });

  it('sem reversão pendente, nenhuma linha leva a marca', async () => {
    render(<HerdPage profile={perfil} />);
    await screen.findAllByText('Lote Recria');
    expect(screen.queryByText('Reversão pendente')).toBeNull();
  });
});

import { reversaoDeNascimentoEmAndamento } from '@/features/herd/services/birthService';

describe('reversaoDeNascimentoEmAndamento (fonte única)', () => {
  it('só o tipo nascimento_reverter fora de `falhou` está em andamento', () => {
    expect(reversaoDeNascimentoEmAndamento({ tipo: 'nascimento_reverter', estado: 'pendente' })).toBe(true);
    expect(reversaoDeNascimentoEmAndamento({ tipo: 'nascimento_reverter', estado: 'enviando' })).toBe(true);
    expect(reversaoDeNascimentoEmAndamento({ tipo: 'nascimento_reverter', estado: 'falhou' })).toBe(false);
    expect(reversaoDeNascimentoEmAndamento({ tipo: 'morte', estado: 'pendente' })).toBe(false);
  });
});
