/**
 * #49 — o que faltava depois da guarda em `gravarPacote`:
 *  - pacote gravado mas SEM conteúdo (todas as contagens obrigatórias em 0) não é "pronto" nem "atualizado":
 *    o aparelho conta como sem dados (aviso + "Tentar de novo");
 *  - o selo mostra o motivo quando o servidor devolveu pacote vazio e o aparelho manteve os dados;
 *  - mensagem única: `mensagemDeFalha('pacote-suspeito')` === `MENSAGEM_PACOTE_VAZIO`.
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, renderHook, screen, waitFor, act } from '@testing-library/react';
import { resetIdbStore, mockSupabase } from './setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';
import { escopoDe, gravarPacote, TABELAS_DO_PACOTE, TABELAS_OPCIONAIS_DO_PACOTE } from '@/lib/bancoLocal';
import { atualizarPacoteDeCampo, _reiniciarPacoteDeCampoParaTeste, MENSAGEM_PACOTE_VAZIO } from '@/lib/pacoteDeCampo';
import { avaliarStatusDoCampo, mensagemDeFalha } from '@/features/field/lib/statusDoAparelho';
import { useEstadoDoCampo } from '@/features/herd/hooks/useEstadoDoCampo';
import { SeloIdadeDados } from '@/components/SeloIdadeDados';
import { temInternetDeVerdade } from '@/lib/rede';
import { garantirSessaoPronta } from '@/lib/sessaoPronta';
import type { Profile } from '@/types';

vi.mock('@/lib/rede', async (o) => ({ ...(await o<typeof import('@/lib/rede')>()), temInternetDeVerdade: vi.fn() }));
vi.mock('@/lib/sessaoPronta', async (o) => ({ ...(await o<typeof import('@/lib/sessaoPronta')>()), garantirSessaoPronta: vi.fn() }));

const alvo = { farmId: FAZENDA_A, userId: ADMIN_A };
const escopo = escopoDe(FAZENDA_A, ADMIN_A);
const perfil: Profile = { id: ADMIN_A, farm_id: FAZENDA_A, role: 'admin', full_name: 'U', created_at: '2026-11-10T12:00:00Z' };

function pacoteTodoVazio() {
  const conjuntos: Record<string, Record<string, unknown>[]> = {};
  for (const t of TABELAS_DO_PACOTE) if (!TABELAS_OPCIONAIS_DO_PACOTE.has(t)) conjuntos[t] = [];
  return criarPacoteFalso({ ...alvo, conjuntos });
}

beforeEach(() => {
  window.matchMedia = window.matchMedia || ((q: string) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false }) as MediaQueryList);
  resetIdbStore();
  usarBancoLocalDeTeste();
  _reiniciarPacoteDeCampoParaTeste();
  vi.mocked(temInternetDeVerdade).mockResolvedValue(false);
  vi.mocked(garantirSessaoPronta).mockResolvedValue(true);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'info').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('aparelho com pacote gravado sem conteúdo', () => {
  it('avaliarStatusDoCampo: contagens zeradas nunca são "pronto"', async () => {
    const meta = await gravarPacote(pacoteTodoVazio(), alvo);
    const s = avaliarStatusDoCampo({ meta, instalado: true });
    expect(s.pronto).toBe(false);
    expect(s.motivos).toEqual(expect.arrayContaining(['sem-lotes', 'sem-pastos']));
  });

  it('useEstadoDoCampo: semDadosLocais é verdadeiro quando todas as contagens obrigatórias são 0', async () => {
    await gravarPacote(pacoteTodoVazio(), alvo);
    const { result } = renderHook(() => useEstadoDoCampo(perfil));
    await waitFor(() => expect(result.current.meta).toBeDefined());
    expect(result.current.semDadosLocais).toBe(true);
  });

  it('useEstadoDoCampo: pacote com conteúdo NÃO é sem dados (mesmo com lotes zerados)', async () => {
    await gravarPacote(criarPacoteFalso({ ...alvo, conjuntos: { lots: [] } }), alvo);
    const { result } = renderHook(() => useEstadoDoCampo(perfil));
    await waitFor(() => expect(result.current.meta).toBeDefined());
    expect(result.current.semDadosLocais).toBe(false);
  });
});

describe('SeloIdadeDados com pacote recusado', () => {
  it('mantém "Dados atualizados" do pacote antigo e mostra a mensagem do pacote vazio', async () => {
    await gravarPacote(criarPacoteFalso(alvo), alvo);
    vi.mocked(temInternetDeVerdade).mockResolvedValue(true);
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: ADMIN_A } } }, error: null });
    mockSupabase.rpc.mockReturnValue({ abortSignal: vi.fn(() => Promise.resolve({ data: pacoteTodoVazio(), error: null })) });

    render(<SeloIdadeDados escopo={escopo} />);
    await screen.findByText(/Dados atualizados agora/);
    expect(screen.queryByText(MENSAGEM_PACOTE_VAZIO)).toBeNull();

    let r: Awaited<ReturnType<typeof atualizarPacoteDeCampo>> | undefined;
    await act(async () => { r = await atualizarPacoteDeCampo(alvo); });
    expect(r).toMatchObject({ ok: false, motivo: 'pacote-suspeito' });
    expect(await screen.findByText(MENSAGEM_PACOTE_VAZIO)).toBeInTheDocument();
    expect(screen.getByText(/Dados atualizados agora/)).toBeInTheDocument();
  });

  it('mensagem única: a do pacote suspeito é a mesma do status do aparelho', () => {
    expect(mensagemDeFalha('pacote-suspeito')).toBe(MENSAGEM_PACOTE_VAZIO);
  });
});

describe('telas com pacote gravado sem conteúdo (aparelho sem internet)', () => {
  beforeEach(async () => {
    Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true });
    await gravarPacote(pacoteTodoVazio(), alvo);
  });

  it('Rebanho mostra "Sem dados do campo" e o botão "Tentar de novo"', async () => {
    const { HerdPage } = await import('@/features/herd/components/HerdPage');
    render(<HerdPage profile={perfil} />);
    expect(await screen.findByText(/Sem dados do campo neste aparelho\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });

  it('useDadosDoAparelho (Campo e Pastos) também conta como sem dados', async () => {
    const { useDadosDoAparelho } = await import('@/features/field/hooks/useDadosDoAparelho');
    const { result } = renderHook(() => useDadosDoAparelho(perfil));
    await waitFor(() => expect(result.current.meta).toBeDefined());
    expect(result.current.semDadosLocais).toBe(true);
  });
});

describe('telas com pacote gravado sem conteúdo, COM internet (não fica "atualizado" com lista vazia)', () => {
  beforeEach(async () => {
    Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true });
    vi.mocked(temInternetDeVerdade).mockResolvedValue(false); // o download automático não repõe o pacote
    await gravarPacote(pacoteTodoVazio(), alvo);
  });

  it('Pastos mostra "Sem dados do campo"', async () => {
    const { PasturesPage } = await import('@/features/pastures/components/PasturesPage');
    const { MemoryRouter } = await import('react-router-dom');
    render(<MemoryRouter><PasturesPage profile={perfil} /></MemoryRouter>);
    expect(await screen.findByText(/Sem dados do campo neste aparelho\./)).toBeInTheDocument();
  });

  it('Modo campo mostra "Sem dados do campo" no lugar dos retiros', async () => {
    const { FieldModePage } = await import('@/features/field/components/FieldModePage');
    const { MemoryRouter } = await import('react-router-dom');
    render(<MemoryRouter><FieldModePage profile={perfil} /></MemoryRouter>);
    expect(await screen.findByText(/Sem dados do campo neste aparelho\./)).toBeInTheDocument();
  });

  it('PastoSelector (transferência) mostra "Sem dados do campo"', async () => {
    const { default: PastoSelector } = await import('@/features/transfers/components/PastoSelector');
    render(<PastoSelector onSelect={() => {}} farmId={FAZENDA_A} userId={ADMIN_A} />);
    expect(await screen.findByText(/Sem dados do campo neste aparelho\./)).toBeInTheDocument();
  });
});
