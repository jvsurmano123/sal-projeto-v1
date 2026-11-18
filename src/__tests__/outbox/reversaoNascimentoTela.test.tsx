/**
 * #37, critério 1 (TELA): com a reversão de nascimento na fila, o card TOTAL DE ANIMAIS
 * do Rebanho cai junto com o registro, a linha do lote leva "Reversão pendente", e ao
 * descartar o total e a marca voltam.
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, within, act } from '@testing-library/react';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from '../helpers/bancoLocalDeTeste';
import { bancoLocal, escopoDe, gravarPacote, lerLinha } from '@/lib/bancoLocal';
import { ArmazemDexiePreguicoso } from '@/lib/outbox/armazemDexie';
import { bancoLocalPorEscopo, tabelasOutboxDe } from '@/lib/outbox/bancoLocalSalCampo';
import { ligarBancoLocal } from '@/lib/outbox/ligar';
import { HerdPage } from '@/features/herd/components/HerdPage';
import type { Profile } from '@/types';
import type { Outbox } from '@/lib/outbox/processador';
import { montarOutboxDeTeste } from './outboxDeTeste';
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

const atual = vi.hoisted(() => ({ outbox: null as unknown as Outbox }));
vi.mock('@/lib/outbox', () => ({
  enfileirar: (...a: Parameters<Outbox['enfileirar']>) => atual.outbox.enfileirar(...a),
  listarPendencias: () => atual.outbox.listarPendencias(),
  descartar: (id: string) => atual.outbox.descartar(id),
  assinarPendencias: (fn: Parameters<Outbox['assinarPendencias']>[0]) => atual.outbox.assinarPendencias(fn),
  aplicarVisaoOtimista: (l: never[]) => atual.outbox.aplicarVisaoOtimista(l),
}));

import { birthService } from '@/features/herd/services/birthService';

const ESCOPO = escopoDe(FAZENDA_A, ADMIN_A);
const LOTE = `${FAZENDA_A}:lote-1`;
const NASC = `${FAZENDA_A}:nasc-1`;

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

const perfil: Profile = { id: ADMIN_A, farm_id: FAZENDA_A, role: 'admin', full_name: 'Usuário Logado', created_at: '2026-11-10T12:00:00Z' };
const total = () => within(screen.getByText('TOTAL DE ANIMAIS').parentElement as HTMLElement).getByText(/^\d+$/).textContent;
const linhaDoLote = (nome: string) => screen.getAllByText(nome).map((e) => e.closest('tr')).find(Boolean) as HTMLElement;

describe('Rebanho: reversão de nascimento offline na fila', () => {
  it('o total cai, a linha do lote leva a marca e descartar devolve tudo', async () => {
    render(<HerdPage profile={perfil} />);
    await screen.findAllByText('Lote Recria');
    await waitFor(() => expect(total()).toBe('65'));
    expect(screen.queryByText('Reversão pendente')).toBeNull();

    await act(async () => { await birthService.revert(FAZENDA_A, NASC, ESCOPO, ADMIN_A); });
    await waitFor(() => expect(total()).toBe('63')); // 2 bezerros saem do lote-1
    expect(within(linhaDoLote('Lote Recria')).getByText('Reversão pendente')).toBeInTheDocument();
    expect(within(linhaDoLote('Lote Engorda')).queryByText('Reversão pendente')).toBeNull();

    const [item] = await atual.outbox.listarPendencias();
    await act(async () => { await atual.outbox.descartar(item.id); });
    await waitFor(() => expect(total()).toBe('65'));
    await waitFor(() => expect(screen.queryByText('Reversão pendente')).toBeNull());
  });
});
