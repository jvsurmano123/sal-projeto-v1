/**
 * Issue #42: o lote provisório (nascimento lançado offline em pasto vazio, com id
 * local não-uuid) aparece nas leituras, mas nenhuma tela de escrita pode oferecê-lo.
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, render, renderHook, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { mockSupabase } from './setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';
import { gravarPacote } from '@/lib/bancoLocal';
import { _reiniciarPacoteDeCampoParaTeste } from '@/lib/pacoteDeCampo';
import { HerdPage } from '@/features/herd/components/HerdPage';
import { MobileHome } from '@/components/MobileHome';
import { usePastures } from '@/features/pastures/hooks/usePastures';
import type { Profile } from '@/types';

const { atualizarPacote } = vi.hoisted(() => ({ atualizarPacote: vi.fn() }));
vi.mock('@/lib/pacoteDeCampo', async (original) => {
  const real = await original<typeof import('@/lib/pacoteDeCampo')>();
  atualizarPacote.mockImplementation(real.atualizarPacoteDeCampo);
  return { ...real, atualizarPacoteDeCampo: atualizarPacote };
});

// Select do Radix não abre no jsdom: troca por <select> nativo (opções visíveis).
vi.mock('@/components/ui/select', async () => {
  const R = await import('react');
  const Select = ({ value, onValueChange, children, disabled }: {
    value?: string; onValueChange?: (v: string) => void; children?: React.ReactNode; disabled?: boolean;
  }) =>
    R.createElement(
      'select',
      { value: value ?? '', disabled, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onValueChange?.(e.target.value) },
      R.createElement('option', { value: '' }, '—'),
      children,
    );
  const Vazio = () => null;
  const Conteudo = ({ children }: { children?: React.ReactNode }) => R.createElement(R.Fragment, null, children);
  const Item = ({ value, children }: { value: string; children?: React.ReactNode }) =>
    R.createElement('option', { value }, children);
  return { Select, SelectTrigger: Vazio, SelectValue: Vazio, SelectContent: Conteudo, SelectItem: Item };
});

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

const T = new Date('2026-11-10T12:00:00Z');
const TRES_DIAS = 3 * 24 * 60 * 60 * 1000;
const ID_LOCAL = 'nascimento-chave-1';
let online = true;
const descritorOnLine = Object.getOwnPropertyDescriptor(navigator, 'onLine');

function perfil(): Profile {
  return { id: ADMIN_A, farm_id: FAZENDA_A, role: 'admin', full_name: 'Usuário Logado', created_at: T.toISOString() };
}

/** Pacote com os lotes de sempre + um lote provisório, 3 dias antes de abrir offline. */
async function prepararComProvisorio() {
  vi.setSystemTime(T);
  const agora = T.toISOString();
  const id = (s: string) => `${FAZENDA_A}:${s}`;
  const lote = (extra: Record<string, unknown>) => ({
    farm_id: FAZENDA_A, supplement_id: null, arquivado_em: null, animais_ao_arquivar: 0, created_at: agora, ...extra,
  });
  const lots = [
    lote({ id: id('lote-1'), name: 'Lote Recria', pasture_id: id('pasto-1'), animal_count: 40 }),
    lote({ id: id('lote-2'), name: 'Lote Engorda', pasture_id: id('pasto-3'), animal_count: 25 }),
    lote({ id: ID_LOCAL, name: 'Bezerros - Pasto 2', pasture_id: id('pasto-2'), animal_count: 3, _provisorio: true }),
  ];
  const p = criarPacoteFalso({ geradoEm: agora, conjuntos: { lots } });
  await gravarPacote(p, { farmId: p.farm_id, userId: p.user_id });
  vi.setSystemTime(new Date(T.getTime() + TRES_DIAS));
  online = false;
}

beforeEach(() => {
  usarBancoLocalDeTeste();
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  online = true;
  Object.defineProperty(navigator, 'onLine', { get: () => online, configurable: true });
  const falha = () => { throw new Error('Supabase chamado offline'); };
  mockSupabase.from.mockImplementation(falha);
  mockSupabase.rpc.mockImplementation(falha);
  mockSupabase.channel.mockImplementation(falha);
  mockSupabase.auth.getSession.mockImplementation(falha);
  _reiniciarPacoteDeCampoParaTeste();
  atualizarPacote.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  if (descritorOnLine) Object.defineProperty(navigator, 'onLine', descritorOnLine);
  mockSupabase.from.mockReset();
  mockSupabase.rpc.mockReset();
  mockSupabase.channel.mockReset();
  mockSupabase.auth.getSession.mockReset();
});

function opcoesDe(select: HTMLElement): string[] {
  return within(select).getAllByRole('option').map((o) => o.textContent ?? '').filter((t) => t !== '—');
}

describe('lote provisório não alimenta escrita (issue #42)', { timeout: 20_000 }, () => {
  it('Rebanho: o lote aparece, mas morte, editar e excluir ficam desabilitados', async () => {
    await prepararComProvisorio();
    render(<HerdPage profile={perfil()} />);

    const linha = (await screen.findAllByText('Bezerros - Pasto 2')).map((el) => el.closest('tr')).find(Boolean)!;
    const botoes = within(linha).getAllByRole('button').filter((b) => b.getAttribute('title')?.includes('aguardando o envio do nascimento'));
    expect(botoes).toHaveLength(3);
    botoes.forEach((b) => expect(b).toBeDisabled());

    // Lote comum segue com os botões habilitados
    const normal = screen.getAllByText('Lote Recria').map((el) => el.closest('tr')).find(Boolean)!;
    expect(within(normal).getByTitle('Editar lote')).toBeEnabled();
    expect(within(normal).getByTitle('Registrar morte')).toBeEnabled();
  });

  it('home mobile: o modal de Morte não lista o lote provisório', async () => {
    await prepararComProvisorio();
    render(<MemoryRouter><MobileHome profile={perfil()} /></MemoryRouter>);
    await screen.findAllByText('Dados de 3 dias atrás');
    fireEvent.click(screen.getByText('Morte'));
    const morte = await screen.findByRole('dialog');
    const [selectLote] = within(morte).getAllByRole('combobox');
    expect(opcoesDe(selectLote)).toEqual(['Lote Engorda (25 cab.)', 'Lote Recria (40 cab.)']);
  });

  it('usePastures: pasto só com o lote provisório aparece ocupado, mas o provisório não é oferecido para escrita', async () => {
    await prepararComProvisorio();
    const { result } = renderHook(() => usePastures({ profile: perfil() }));
    await waitFor(() => expect(result.current.state.lots.length).toBeGreaterThan(0));
    const { state, actions } = result.current;

    // Ocupação: o provisório conta como lote ativo do pasto 2
    expect(state.lots.map((l) => l.id)).toContain(ID_LOCAL);
    act(() => actions.setPastureListSearch('Bezerros'));
    await waitFor(() => expect(result.current.state.pasturesDisplayedInList.map((p) => p.id)).toEqual([`${FAZENDA_A}:pasto-2`]));

    // Escrita: reatribuir/editar lote só enxerga lotes com id de servidor
    const ids = result.current.state.lotsParaEscrita.map((l) => l.id);
    expect(ids).toContain(`${FAZENDA_A}:lote-1`);
    expect(ids).not.toContain(ID_LOCAL);
  });
});
