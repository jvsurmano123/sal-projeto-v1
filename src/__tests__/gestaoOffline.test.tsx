/**
 * Telas de GESTÃO offline: com o servidor fora do ar (ou o aparelho sem sinal)
 * elas caem no banco local (pacote de campo) em vez de abrir vazias.
 *
 * Cenário: pacote gravado no instante T; o relógio anda 3 dias; o aparelho
 * fica offline e o supabase lança erro em qualquer consulta.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { respeitarRange } from './helpers/rangeDoPostgrest';
import { renderHook, waitFor, act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { resetIdbStore, mockSupabase } from './setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, FAZENDA_B, ADMIN_A, CAPATAZ_A } from './helpers/bancoLocalDeTeste';
import { gravarPacote, escopoDe } from '@/lib/bancoLocal';
import { cacheOfflineData, getCachedData } from '@/lib/CacheEngine';
import { useOfflineData } from '@/hooks/useOfflineData';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { useDistributionCharts } from '@/features/dashboard/hooks/useDistributionCharts';
import { useMonthlyConsumption } from '@/features/dashboard/hooks/useMonthlyConsumption';
import { useReports } from '@/features/reports/hooks/useReports';
import { useTeam } from '@/features/users/hooks/useTeam';
import { useSettings } from '@/features/settings/hooks/useSettings';
import { useSupplements } from '@/features/supplements/hooks/useSupplements';
import { SupplementsPage } from '@/features/supplements/components/SupplementsPage';
import { useConfinement } from '@/features/confinement/hooks/useConfinement';
import { useReplacement } from '@/features/replacement/hooks/useReplacement';
import { usePastureAgronomic } from '@/features/pastures/hooks/usePastureAgronomic';
import type { Profile } from '@/types';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

const ADMIN_B = 'admin-b';
const T = new Date('2026-11-10T12:00:00Z');
const TRES_DIAS = 3 * 24 * 60 * 60 * 1000;

function definirOnline(valor: boolean) {
  Object.defineProperty(navigator, 'onLine', { get: () => valor, configurable: true });
}

/** Qualquer consulta ao supabase lança erro (servidor fora do ar). */
function servidorLancaErro() {
  mockSupabase.from.mockImplementation(() => {
    throw new Error('Failed to fetch');
  });
  mockSupabase.rpc.mockImplementation(() => {
    throw new Error('Failed to fetch');
  });
}

/**
 * Builder encadeável do supabase-js: todo método devolve o próprio builder e o
 * `await` resolve com a resposta da tabela.
 */
function servidorResponde(respostas: Record<string, { data: unknown[] | null; error: unknown }>) {
  mockSupabase.from.mockImplementation((tabela: string) => {
    const resposta = respostas[tabela] ?? { data: [], error: null };
    const builder: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'lt', 'is', 'order', 'range', 'abortSignal', 'limit']) {
      builder[m] = () => builder;
    }
    builder.then = (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) =>
      Promise.resolve(resposta).then(ok, falha);
    return respeitarRange(builder);
  });
}

function perfil(farmId: string, userId: string, role: Profile['role'] = 'admin'): Profile {
  return { id: userId, farm_id: farmId, role, full_name: 'Usuário Logado', created_at: T.toISOString() };
}

const id = (farmId: string, s: string) => `${farmId}:${s}`;

/** Pacote padrão + confinamento, reposição e um vínculo de capataz. */
function pacoteDaFazenda(farmId: string, userId: string) {
  return criarPacoteFalso({
    farmId,
    userId,
    geradoEm: T.toISOString(),
    retiroIds: [id(farmId, 'retiro-1')],
    conjuntos: {
      confinement_data: [
        { id: id(farmId, 'conf-1'), farm_id: farmId, retiro_id: id(farmId, 'retiro-1'), year: 2025, month: 6, num_animals: 100, gmd: 1.2 },
        { id: id(farmId, 'conf-2'), farm_id: farmId, retiro_id: id(farmId, 'retiro-1'), year: 2026, month: 3, num_animals: 50, gmd: 1.5 },
      ],
      replacement_data: [
        { id: id(farmId, 'rep-1'), farm_id: farmId, retiro_id: id(farmId, 'retiro-2'), year: 2026, month: 2, num_animals: 30, avg_weight_kg: 200 },
      ],
    },
  });
}

const perfilA = perfil(FAZENDA_A, ADMIN_A);

beforeEach(async () => {
  resetIdbStore();
  usarBancoLocalDeTeste();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T);
  definirOnline(true);
  await gravarPacote(pacoteDaFazenda(FAZENDA_A, ADMIN_A), { farmId: FAZENDA_A, userId: ADMIN_A });
  await gravarPacote(pacoteDaFazenda(FAZENDA_B, ADMIN_B), { farmId: FAZENDA_B, userId: ADMIN_B });
  // Três dias depois, sem sinal e com o servidor fora do ar.
  vi.setSystemTime(new Date(T.getTime() + TRES_DIAS));
  definirOnline(false);
  servidorLancaErro();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  definirOnline(true);
});

describe('Telas de gestão offline abrem com os dados do aparelho', () => {
  it('Dashboard: números a partir dos lotes locais', async () => {
    const { result } = renderHook(() => useDashboard(perfilA));
    await waitFor(() => expect(result.current.state.loading).toBe(false));

    expect(result.current.state.dadosDoAparelho).toBe(true);
    expect(result.current.state.lots.map((l) => l.name).sort()).toEqual(['Lote Engorda', 'Lote Recria']); // arquivado fora
    expect(result.current.computed.totalAnimals).toBe(65);
    // (40 + 25) cab × 100 g × 7 dias = 45,5 kg
    expect(result.current.computed.totalWeeklyKg).toBeCloseTo(45.5);
    expect(result.current.state.farm?.bag_weight_kg).toBe(30);
    expect(result.current.state.enrichedLots.find((l) => l.name === 'Lote Recria')?.pastures?.retiros?.name).toBe('Retiro Sede');
  });

  it('Dashboard: gráficos e consumo do mês a partir das distribuições locais', async () => {
    const graficos = renderHook(() => useDistributionCharts(perfilA, 30));
    await waitFor(() => expect(graficos.result.current.loading).toBe(false));
    expect(graficos.result.current.error).toBeNull();
    expect(graficos.result.current.dadosDoAparelho).toBe(true);
    expect(graficos.result.current.retiroDistribution).toEqual([
      expect.objectContaining({ nome: 'Retiro Sede', kg: 120 }),
    ]);
    expect(graficos.result.current.consumption.reduce((t, m) => t + m.kg, 0)).toBe(120);

    const consumo = renderHook(() => useMonthlyConsumption(perfilA));
    await waitFor(() => expect(consumo.result.current.loading).toBe(false));
    expect(consumo.result.current.error).toBeNull();
    expect(consumo.result.current.dadosDoAparelho).toBe(true);
    expect(consumo.result.current.totalDeliveredKg).toBe(120);
  });

  it('Relatórios: distribuições do período, com aviso quando o período passa da janela local', async () => {
    const { result } = renderHook(() => useReports({ profile: perfilA }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.distribuicoesDoAparelho).toBe(true);
    expect(result.current.filteredRecords).toHaveLength(1);
    expect(result.current.totalKg).toBe(120);
    expect(result.current.filteredRecords[0].retiroInfo?.name).toBe('Retiro Sede');
    expect(result.current.avisoOffline).toContain('60 dias');
    expect(result.current.periodoAlemDoAparelho).toBe(false);

    // Período que começa antes dos 60 dias salvos no aparelho
    act(() => result.current.setStartDate('2026-01-01'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() => expect(result.current.periodoAlemDoAparelho).toBe(true));
    expect(result.current.avisoOffline).toMatch(/começa antes/);
    expect(result.current.filteredRecords).toHaveLength(1);

    // Período sem a entrega
    act(() => {
      result.current.setStartDate('2026-11-11');
      result.current.setEndDate('2026-11-13');
    });
    // O período só vale depois de uma pausa na digitação (evita uma consulta por tecla).
    await waitFor(() => expect(result.current.periodo).toEqual({ inicio: '2026-11-11', fim: '2026-11-13' }));
    await waitFor(() => expect(result.current.atualizando).toBe(false));
    await waitFor(() => expect(result.current.filteredRecords).toHaveLength(0));
  });

  it('Equipe: perfis e vínculos de capataz do aparelho', async () => {
    const { result } = renderHook(() => useTeam(perfilA));
    await waitFor(() => expect(result.current.teamLoading).toBe(false));

    expect(result.current.dadosDoAparelho).toBe(true);
    expect(result.current.team.map((p) => p.full_name).sort()).toEqual(['Peão Um', 'Usuário Logado']);
    const logado = result.current.team.find((p) => p.id === ADMIN_A);
    expect(logado?.retiro_capatazes?.[0]?.retiros?.name).toBe('Retiro Sede');
    await waitFor(() => expect(result.current.retiros.map((r) => r.name)).toEqual(['Retiro Fundo', 'Retiro Sede']));
  });

  it('Configurações: dados da fazenda do aparelho', async () => {
    const { result } = renderHook(() => useSettings({ profile: perfilA }));
    await waitFor(() => expect(result.current.farmLoading).toBe(false));
    expect(result.current.dadosDoAparelho).toBe(true);
    expect(result.current.farm?.id).toBe(FAZENDA_A);
    expect(result.current.editVehicleCapacity).toBe(1000);
  });

  it('Suplementos: lista local e a tela abre com o aviso e o selo de idade', async () => {
    const { result } = renderHook(() => useSupplements(perfilA));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.dadosDoAparelho).toBe(true);
    expect(result.current.data.map((s) => s.name)).toEqual(['Proteinado']);

    render(
      <MemoryRouter>
        <SupplementsPage profile={perfilA} />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Proteinado')).toBeInTheDocument();
    expect(screen.getByText(/Offline: mostrando os dados salvos no aparelho/)).toBeInTheDocument();
    expect(await screen.findByText(/Dados de 3 dias atrás/)).toBeInTheDocument();
  });

  it('Confinamento e Reposição: linhas do aparelho por escopo', async () => {
    const conf = renderHook(() => useConfinement({ profile: perfilA }));
    await waitFor(() => expect(conf.result.current.state.loading).toBe(false));
    expect(conf.result.current.state.dadosDoAparelho).toBe(true);
    expect(conf.result.current.state.data.map((r) => `${r.year}-${r.month}`)).toEqual(['2026-3', '2025-6']);
    expect(conf.result.current.computed.metrics?.totalAnimals).toBe(150);

    const rep = renderHook(() => useReplacement({ profile: perfilA }));
    await waitFor(() => expect(rep.result.current.state.loading).toBe(false));
    expect(rep.result.current.state.dadosDoAparelho).toBe(true);
    expect(rep.result.current.state.data).toHaveLength(1);
    expect(rep.result.current.computed.metrics?.totalAnimals).toBe(30);
  });

  it('Agronomia do pasto: pastos, lotes ativos e retiros do aparelho', async () => {
    const { result } = renderHook(() => usePastureAgronomic({ profile: perfilA }));
    await waitFor(() => expect(result.current.state.loading).toBe(false));
    await waitFor(() => expect(result.current.state.pastures).toHaveLength(3));
    expect(result.current.state.dadosDoAparelho).toBe(true);
    const pasto1 = result.current.state.pastures.find((p) => p.name === 'Pasto 1');
    expect(pasto1?.active_animals).toBe(40);
    expect(pasto1?.retiro_name).toBe('Retiro Sede');
  });

  it('online com o servidor dando erro também cai no banco do aparelho', async () => {
    definirOnline(true);
    servidorResponde({ lots: { data: null, error: { message: 'boom' } } });
    const { result } = renderHook(() => useDashboard(perfilA));
    await waitFor(() => expect(result.current.state.loading).toBe(false));
    expect(result.current.computed.totalAnimals).toBe(65);
    expect(result.current.state.dadosDoAparelho).toBe(true);
  });
});

describe('useOfflineData: troca de chave e erros', () => {
  it('ao trocar de chave não mostra o dado da chave anterior', async () => {
    await cacheOfflineData('teste_chave_a', { data: [{ id: 'linha-a' }], cachedAt: Date.now() });
    const { result, rerender } = renderHook(
      ({ chave }) => useOfflineData<{ id: string }>({ key: chave, tableName: 'lots' }),
      { initialProps: { chave: 'teste_chave_a' } },
    );
    await waitFor(() => expect(result.current.data).toEqual([{ id: 'linha-a' }]));

    rerender({ chave: 'teste_chave_b' });
    // Já no render da troca: nada da chave A.
    expect(result.current.data).toEqual([]);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toEqual([]);
  });

  it('a chave do confinamento separa as fazendas', async () => {
    const perfilB = perfil(FAZENDA_B, ADMIN_B);
    const { result, rerender } = renderHook(({ p }) => useConfinement({ profile: p }), {
      initialProps: { p: perfilA },
    });
    await waitFor(() => expect(result.current.state.data).toHaveLength(2));
    expect(result.current.state.data.every((r) => r.farm_id === FAZENDA_A)).toBe(true);

    rerender({ p: perfilB });
    expect(result.current.state.data.some((r) => r.farm_id === FAZENDA_A)).toBe(false);
    await waitFor(() => expect(result.current.state.data).toHaveLength(2));
    expect(result.current.state.data.every((r) => r.farm_id === FAZENDA_B)).toBe(true);
  });

  it('um erro do servidor não apaga o cache', async () => {
    definirOnline(true);
    await cacheOfflineData('teste_insumos', { data: [{ id: 'ins-1', name: 'Ureia' }], cachedAt: Date.now() });
    servidorResponde({ supplement_ingredients: { data: null, error: { message: 'timeout' } } });

    const { result } = renderHook(() =>
      useOfflineData<{ id: string; name: string }>({ key: 'teste_insumos', tableName: 'supplement_ingredients' }),
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeTruthy();
    expect(result.current.data).toEqual([{ id: 'ins-1', name: 'Ureia' }]);
    const cache = await getCachedData<{ data: unknown[] }>('teste_insumos');
    expect(cache?.data).toEqual([{ id: 'ins-1', name: 'Ureia' }]);
  });

  it('Dashboard: erro do servidor depois de um carregamento bom não troca os gráficos', async () => {
    definirOnline(true);
    const lote = { id: 'srv-lote', animal_count: 10, pasture_id: 'srv-pasto', supplement_id: 'srv-sup', created_at: '2026-01-01T00:00:00Z', arquivado_em: null, animais_ao_arquivar: 0 };
    servidorResponde({
      retiros: { data: [{ id: 'srv-retiro', name: 'Retiro do Servidor' }], error: null },
      lots: { data: [lote], error: null },
      supplements: { data: [{ id: 'srv-sup', consumption_g_day: 100 }], error: null },
      pastures: { data: [{ id: 'srv-pasto', name: 'P', retiro_id: 'srv-retiro' }], error: null },
      transferencias: { data: [], error: null },
      distributions: { data: [{ id: 'srv-d', lot_id: 'srv-lote', amount_delivered_kg: 500, delivery_date: '2026-11-12T10:00:00Z' }], error: null },
    });
    mockSupabase.rpc.mockImplementation(() => mockSupabase.from('rpc_sem_linhas')); // listar_mortes: nenhuma morte
    const { result } = renderHook(() => useDistributionCharts(perfilA, 30));
    await waitFor(() => expect(result.current.retiroDistribution[0]?.nome).toBe('Retiro do Servidor'));
    expect(result.current.dadosDoAparelho).toBe(false);

    servidorLancaErro();
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.retiroDistribution).toEqual([expect.objectContaining({ nome: 'Retiro do Servidor', kg: 500 })]);
    expect(result.current.dadosDoAparelho).toBe(false);
  });
});

describe('Capataz (foreman) offline: só o retiro dele', () => {
  const R1 = id(FAZENDA_A, 'retiro-1');
  const capataz: Profile = { ...perfil(FAZENDA_A, CAPATAZ_A, 'foreman'), retiro_ids: [R1] };

  /** Pacote do capataz com pastos/lotes em retiro-1 (pasto-1, lote-1) e retiro-2 (pasto-3, lote-2). */
  beforeEach(async () => {
    vi.setSystemTime(T);
    await gravarPacote(
      criarPacoteFalso({ farmId: FAZENDA_A, userId: CAPATAZ_A, role: 'foreman', retiroIds: [R1], geradoEm: T.toISOString() }),
      { farmId: FAZENDA_A, userId: CAPATAZ_A },
    );
    vi.setSystemTime(new Date(T.getTime() + TRES_DIAS));
    expect(escopoDe(FAZENDA_A, CAPATAZ_A)).toBeTruthy();
  });

  it('Dashboard: retiros e pastos só do retiro-1', async () => {
    const { result } = renderHook(() => useDashboard(capataz));
    await waitFor(() => expect(result.current.state.loading).toBe(false));
    expect(result.current.state.dadosDoAparelho).toBe(true);
    expect(result.current.state.retiros.map((r) => r.id)).toEqual([R1]);
    expect(result.current.state.pastures.map((p) => p.name).sort()).toEqual(['Pasto 1', 'Pasto 2']);
    expect(result.current.state.pastures.every((p) => p.retiro_id === R1)).toBe(true);
  });

  // Gap: lerLotesLocais só filtra por fazenda (o comentário em gestaoLocal.ts supõe que o
  // pacote já veio filtrado pelo RLS). Se o pacote trouxer lote de outro retiro, o capataz vê.
  it.fails('Dashboard: lotes de pastos de outro retiro não aparecem (GAP: só filtra por fazenda)', async () => {
    const { result } = renderHook(() => useDashboard(capataz));
    await waitFor(() => expect(result.current.state.loading).toBe(false));
    await waitFor(() => expect(result.current.state.lots.length).toBeGreaterThan(0));
    // permitido presente (carregou) e só então a asserção do vazamento
    expect(result.current.state.lots.map((l) => l.name)).toContain('Lote Recria');
    expect(result.current.state.lots.map((l) => l.name)).not.toContain('Lote Engorda');
  });

  it('Relatórios: retiros e pastos só do retiro-1', async () => {
    const { result } = renderHook(() => useReports({ profile: capataz }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.distribuicoesDoAparelho).toBe(true);
    expect(result.current.retiros.map((r) => r.id)).toEqual([R1]);
    expect(result.current.pastures.map((p) => p.name).sort()).toEqual(['Pasto 1', 'Pasto 2']);
    // a distribuição do lote-1 (retiro-1) aparece com o retiro certo
    expect(result.current.filteredRecords).toHaveLength(1);
    expect(result.current.filteredRecords[0].retiroInfo?.name).toBe('Retiro Sede');
  });

  // Gap: tela de gestão da equipe lista todos os retiros de propósito
  // (`role: 'admin'` em useTeam.ts), então o capataz vê o retiro-2.
  it.fails('Equipe: só o retiro-1 (GAP: useTeam lista todos os retiros da fazenda)', async () => {
    const { result } = renderHook(() => useTeam(capataz));
    await waitFor(() => expect(result.current.teamLoading).toBe(false));
    await waitFor(() => expect(result.current.retiros.length).toBeGreaterThan(0));
    // permitido presente (carregou) e só então a asserção do vazamento
    expect(result.current.retiros.map((r) => r.name)).toContain('Retiro Sede');
    expect(result.current.retiros.map((r) => r.name)).not.toContain('Retiro Fundo');
  });

  // Gap: usePastureAgronomic chama lerPastosComRetiro sem role/retiro_ids
  // ("o RLS/pacote já restringe"), então pasto do retiro-2 aparece no pacote local.
  it.fails('Agronomia: só pastos do retiro-1 (GAP: leitura local sem filtro de capataz)', async () => {
    const { result } = renderHook(() => usePastureAgronomic({ profile: capataz }));
    await waitFor(() => expect(result.current.state.loading).toBe(false));
    await waitFor(() => expect(result.current.state.pastures.length).toBeGreaterThan(0));
    // permitido presente (carregou) e só então a asserção do vazamento
    expect(result.current.state.pastures.map((p) => p.name)).toEqual(expect.arrayContaining(['Pasto 1', 'Pasto 2']));
    expect(result.current.state.pastures.map((p) => p.name)).not.toContain('Pasto 10');
  });

  it('pasto de retiro inexistente não aparece no Dashboard nem na Agronomia (inner join)', async () => {
    await gravarPacote(
      criarPacoteFalso({
        farmId: FAZENDA_A, userId: ADMIN_A, geradoEm: T.toISOString(),
        conjuntos: {
          pastures: [
            { id: id(FAZENDA_A, 'pasto-1'), retiro_id: R1, name: 'Pasto 1', geometry: null, capacity: 100 },
            { id: id(FAZENDA_A, 'pasto-orfao'), retiro_id: id(FAZENDA_A, 'retiro-fantasma'), name: 'Pasto Órfão', geometry: null, capacity: 10 },
          ],
        },
      }),
      { farmId: FAZENDA_A, userId: ADMIN_A },
    );
    const dash = renderHook(() => useDashboard(perfilA));
    await waitFor(() => expect(dash.result.current.state.loading).toBe(false));
    expect(dash.result.current.state.pastures.map((p) => p.name)).toEqual(['Pasto 1']);

    const agro = renderHook(() => usePastureAgronomic({ profile: perfilA }));
    await waitFor(() => expect(agro.result.current.state.pastures).toHaveLength(1));
    expect(agro.result.current.state.pastures[0].name).toBe('Pasto 1');
  });
});

describe('Relatórios offline: janela do servidor (meta.janelas)', () => {
  it('janela distribuicoes_desde do pacote define o aviso; sem ela vale ultimoPacoteEm − 60 dias', async () => {
    // Pacote novo da fazenda A com a janela do servidor em 2026-01-01.
    vi.setSystemTime(T);
    const pacote = pacoteDaFazenda(FAZENDA_A, ADMIN_A);
    pacote.janelas = { distribuicoes_desde: '2026-01-01T00:00:00Z' };
    await gravarPacote(pacote, { farmId: FAZENDA_A, userId: ADMIN_A });
    vi.setSystemTime(new Date(T.getTime() + TRES_DIAS));

    const { result } = renderHook(() => useReports({ profile: perfilA }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.periodoAlemDoAparelho).toBe(false);

    // 2026-01-01 não é "antes" da janela do servidor...
    act(() => result.current.setStartDate('2026-01-01'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.periodoAlemDoAparelho).toBe(false);

    // ...mas 2025-12-31 é, e o aviso cita 01/01/2026.
    act(() => result.current.setStartDate('2025-12-31'));
    await waitFor(() => expect(result.current.periodoAlemDoAparelho).toBe(true));
    expect(result.current.avisoOffline).toContain('01/01/2026');
  });

  it('sem janela do servidor, o fallback (−60 dias) vale: 2026-09-11 ainda cabe, 2026-09-10 não', async () => {
    const { result } = renderHook(() => useReports({ profile: perfilA }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => result.current.setStartDate('2026-09-11'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.periodoAlemDoAparelho).toBe(false);
    act(() => result.current.setStartDate('2026-09-10'));
    await waitFor(() => expect(result.current.periodoAlemDoAparelho).toBe(true));
    expect(result.current.avisoOffline).toContain('11/09/2026');
  });
});
