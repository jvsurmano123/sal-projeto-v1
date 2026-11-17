/**
 * Rebanho, mortes, nascimentos e home mobile leem do banco local (pacote de campo).
 *
 * Cenário do dono: o peão conecta uma vez na sede, vai para o pasto e trabalha
 * dias sem sinal. Cada tela precisa abrir com os dados do pacote mesmo sem nunca
 * ter sido aberta no aparelho — e sem tocar no Supabase.
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { mockSupabase } from './setup';
import {
  usarBancoLocalDeTeste,
  criarPacoteFalso,
  FAZENDA_A,
  FAZENDA_B,
  ADMIN_A,
  CAPATAZ_A,
} from './helpers/bancoLocalDeTeste';
import { gravarPacote } from '@/lib/bancoLocal';
import { _reiniciarPacoteDeCampoParaTeste } from '@/lib/pacoteDeCampo';
import { HerdPage } from '@/features/herd/components/HerdPage';
import { MobileHome } from '@/components/MobileHome';
import { birthService } from '@/features/herd/services/birthService';
import type { Profile } from '@/types';

// Hook do pacote REAL; só o download é espionado (e roda o código de verdade).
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

// ─── Relógio, conexão e Supabase proibido ────────────────────────────────────

const T = new Date('2026-11-10T12:00:00Z');
const TRES_DIAS = 3 * 24 * 60 * 60 * 1000;

let online = true;
const descritorOnLine = Object.getOwnPropertyDescriptor(navigator, 'onLine');

function proibirSupabase() {
  const falha = (nome: string) => () => {
    throw new Error(`Supabase chamado offline (${nome})`);
  };
  mockSupabase.from.mockImplementation(falha('from'));
  mockSupabase.rpc.mockImplementation(falha('rpc'));
  mockSupabase.channel.mockImplementation(falha('channel'));
  mockSupabase.auth.getSession.mockImplementation(falha('auth.getSession'));
}

function perfil(role: Profile['role'], id = ADMIN_A, farmId = FAZENDA_A, retiroIds?: string[]): Profile {
  return { id, farm_id: farmId, role, full_name: 'Usuário Logado', created_at: T.toISOString(), retiro_ids: retiroIds };
}

/** Grava o pacote em T, avança para T + 3 dias e derruba a conexão. */
async function prepararCampo(pacotes: Array<Parameters<typeof criarPacoteFalso>[0]>) {
  vi.setSystemTime(T);
  for (const opcoes of pacotes) {
    const p = criarPacoteFalso({ ...opcoes, geradoEm: T.toISOString() });
    await gravarPacote(p, { farmId: p.farm_id, userId: p.user_id });
  }
  vi.setSystemTime(new Date(T.getTime() + TRES_DIAS));
  online = false;
}

beforeEach(() => {
  usarBancoLocalDeTeste();
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  online = true;
  Object.defineProperty(navigator, 'onLine', { get: () => online, configurable: true });
  proibirSupabase();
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

// ─── Testes ──────────────────────────────────────────────────────────────────

describe('cada tela de campo abre offline sem nunca ter sido aberta, 3 dias depois', { timeout: 20_000 }, () => {
  it('Rebanho: lotes ativos e arquivados, histórico de mortes e de nascimentos e o selo de idade', async () => {
    await prepararCampo([{}]);
    render(<HerdPage profile={perfil('admin')} />);

    // Lotes ativos com os joins de pasto e suplemento montados do banco local
    expect(await screen.findByText('Lote Engorda')).toBeInTheDocument();
    const linhaRecria = screen.getAllByText('Lote Recria').map((el) => el.closest('tr')).find(Boolean)!;
    expect(within(linhaRecria).getByText('Pasto 1')).toBeInTheDocument();
    expect(within(linhaRecria).getByText('Proteinado')).toBeInTheDocument();
    expect(screen.queryByText('Lote Vendido')).toBeNull();

    // Selo com a idade do pacote
    expect(await screen.findByText('Dados de 3 dias atrás')).toBeInTheDocument();

    // Histórico de mortes (lote juntado a partir dos lotes locais)
    expect(screen.getByText('Usuário Logado')).toBeInTheDocument();
    const linhasDaTabela = screen.getAllByRole('row').map((r) => r.textContent ?? '');
    expect(linhasDaTabela.some((t) => t.includes('Lote Recria') && t.includes('Usuário Logado'))).toBe(true);

    // Arquivados
    fireEvent.click(screen.getByRole('button', { name: /Arquivados/ }));
    expect(await screen.findByText('Lote Vendido')).toBeInTheDocument();

    // Nascimentos: o mês do pacote tem os 2 bezerros, com o pasto do registro
    fireEvent.click(screen.getByRole('button', { name: 'Nascimentos' }));
    const mes = await screen.findByRole('button', { name: /Nov '26/ });
    expect(within(mes).getByText('2 nascimentos')).toBeInTheDocument();
    if (!screen.queryByText('2x M')) fireEvent.click(mes);
    expect(await screen.findByText('2x M')).toBeInTheDocument();

    expect(mockSupabase.from).not.toHaveBeenCalled();
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('Rebanho: modal de Morte lista os lotes e modal de Nascimento lista pastos e raças', async () => {
    await prepararCampo([{}]);
    const { unmount } = render(<HerdPage profile={perfil('admin')} />);
    await screen.findByText('Lote Engorda');

    fireEvent.click(screen.getAllByTitle('Registrar morte')[0]);
    const morte = await screen.findByRole('dialog');
    const [selectLote] = within(morte).getAllByRole('combobox');
    expect(opcoesDe(selectLote)).toEqual(['Lote Engorda (25 cab.)', 'Lote Recria (40 cab.)']);
    unmount();

    render(<HerdPage profile={perfil('admin')} />);
    await screen.findByText('Lote Engorda');
    fireEvent.click(screen.getByRole('button', { name: /NASCIMENTOS/ }));
    const nasc = await screen.findByRole('dialog');
    const [selectPasto, selectRaca] = within(nasc).getAllByRole('combobox');
    expect(opcoesDe(selectPasto)).toEqual(['Pasto 1', 'Pasto 2', 'Pasto 10']);
    expect(opcoesDe(selectRaca)).toEqual(['Angus', 'Nelore']);

    expect(mockSupabase.from).not.toHaveBeenCalled();
  });

  it('home mobile: modais de Nascimento (pastos e raças) e Morte (lotes ativos) com os dados do pacote', async () => {
    await prepararCampo([{}]);
    const { unmount } = render(<MemoryRouter><MobileHome profile={perfil('admin')} /></MemoryRouter>);
    // A idade aparece no selo do topo e no card "Pronto para o campo".
    expect((await screen.findAllByText('Dados de 3 dias atrás')).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByText('Nascimento'));
    const nasc = await screen.findByRole('dialog');
    const [selectPasto, selectRaca] = within(nasc).getAllByRole('combobox');
    await waitFor(() => expect(opcoesDe(selectPasto)).toEqual(['Pasto 1', 'Pasto 2', 'Pasto 10']));
    expect(opcoesDe(selectRaca)).toEqual(['Angus', 'Nelore']);
    unmount();

    render(<MemoryRouter><MobileHome profile={perfil('admin')} /></MemoryRouter>);
    await screen.findAllByText('Dados de 3 dias atrás');
    fireEvent.click(screen.getByText('Morte'));
    const morte = await screen.findByRole('dialog');
    const [selectLote] = within(morte).getAllByRole('combobox');
    expect(opcoesDe(selectLote)).toEqual(['Lote Engorda (25 cab.)', 'Lote Recria (40 cab.)']);

    expect(mockSupabase.from).not.toHaveBeenCalled();
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('detalhes do lote: nascimentos por raça e sexo saem do banco local', async () => {
    await prepararCampo([{}]);
    const escopo = `${FAZENDA_A}:${ADMIN_A}`;
    expect(await birthService.getLotBirthBreakdown(escopo, `${FAZENDA_A}:lote-1`)).toEqual([
      { breed_id: `${FAZENDA_A}:raca-1`, breed_name: 'Nelore', sex: 'macho', quantity: 2 },
    ]);
    expect(await birthService.getLotBirthBreakdown(escopo, `${FAZENDA_A}:lote-2`)).toEqual([]);
  });

  it('capataz: mostra o que o servidor mandou (só o retiro dele), sem refiltrar', async () => {
    const retiro1 = `${FAZENDA_A}:retiro-1`;
    const base = criarPacoteFalso({ userId: CAPATAZ_A, role: 'foreman', retiroIds: [retiro1] });
    const pastos = (base.pastures as Array<Record<string, unknown>>).filter((p) => p.retiro_id === retiro1);
    const lotes = (base.lots as Array<Record<string, unknown>>).filter((l) => l.id === `${FAZENDA_A}:lote-1`);
    await prepararCampo([{ userId: CAPATAZ_A, role: 'foreman', retiroIds: [retiro1], conjuntos: { pastures: pastos, lots: lotes } }]);

    // O perfil em memória nem traz os retiros: a lista não pode depender disso
    render(<HerdPage profile={perfil('foreman', CAPATAZ_A)} />);
    const linha = (await screen.findAllByText('Lote Recria')).map((el) => el.closest('tr')).find(Boolean)!;
    expect(within(linha).getByText('Pasto 1')).toBeInTheDocument();
    expect(screen.queryByText('Lote Engorda')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /NASCIMENTOS/ }));
    const nasc = await screen.findByRole('dialog');
    const [selectPasto] = within(nasc).getAllByRole('combobox');
    expect(opcoesDe(selectPasto)).toEqual(['Pasto 1', 'Pasto 2']);
    expect(mockSupabase.from).not.toHaveBeenCalled();
  });

  it('isolamento: o escopo de outro usuário/fazenda no mesmo banco não aparece', async () => {
    const intruso = (s: string) => `${FAZENDA_B}:${s}`;
    await prepararCampo([
      {},
      {
        farmId: FAZENDA_B,
        userId: 'admin-b',
        conjuntos: {
          lots: [{ id: intruso('lote-x'), farm_id: FAZENDA_B, name: 'Lote Intruso', pasture_id: intruso('pasto-1'), supplement_id: null, animal_count: 7, arquivado_em: null }],
          breeds: [{ id: intruso('raca-x'), farm_id: FAZENDA_B, name: 'Raça Intrusa' }],
          pastures: [{ id: intruso('pasto-1'), retiro_id: intruso('retiro-1'), name: 'Pasto Intruso', geometry: null, capacity: 1 }],
        },
      },
    ]);

    render(<HerdPage profile={perfil('admin')} />);
    expect(await screen.findByText('Lote Engorda')).toBeInTheDocument();
    expect(screen.queryByText('Lote Intruso')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /NASCIMENTOS/ }));
    const nasc = await screen.findByRole('dialog');
    const [selectPasto, selectRaca] = within(nasc).getAllByRole('combobox');
    expect(opcoesDe(selectPasto)).not.toContain('Pasto Intruso');
    expect(opcoesDe(selectRaca)).not.toContain('Raça Intrusa');
  });

  it('usuário que só tem pacote de OUTRO escopo no aparelho vê o aviso, não uma lista vazia muda', async () => {
    await prepararCampo([{ farmId: FAZENDA_B, userId: 'admin-b' }]);

    render(<HerdPage profile={perfil('admin')} />);
    expect(await screen.findByText('Sem dados do campo neste aparelho.')).toBeInTheDocument();
    expect(screen.getByText('Conecte-se para preparar.')).toBeInTheDocument();
    expect(screen.queryByText('Lote Recria')).toBeNull();
    expect(screen.queryByText('Nenhum lote registrado para os filtros selecionados.')).toBeNull();
  });

  it('home mobile sem pacote: mostra o aviso e mantém o menu', async () => {
    online = false;
    render(<MemoryRouter><MobileHome profile={perfil('admin')} /></MemoryRouter>);
    expect(await screen.findByText('Sem dados do campo neste aparelho.')).toBeInTheDocument();
    expect(screen.getByText('Rebanho')).toBeInTheDocument();
    expect(mockSupabase.from).not.toHaveBeenCalled();
  });
});

describe('refresh baixa o pacote de novo', () => {
  it('"Tentar de novo" chama atualizar({ forcar: true })', async () => {
    online = false;
    render(<HerdPage profile={perfil('admin')} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(atualizarPacote).toHaveBeenCalledWith({ farmId: FAZENDA_A, userId: ADMIN_A }, { forcar: true }));
  });
});
