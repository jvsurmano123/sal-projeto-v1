import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { resetIdbStore, mockSupabase } from './setup';

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

// Outbox em memória rodando os executores reais (ver outbox/outboxFalsaCampoETransferencia.ts).
vi.mock('@/lib/outbox', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/outbox')>();
  const { outboxFalsa } = await import('./outbox/outboxFalsaCampoETransferencia');
  return { ...original, ...outboxFalsa.api };
});

import { toast } from 'sonner';
import type { Lot, Profile } from '@/types';
import {
  lotesDaRotaDeCampo,
  montarStatusEntregas,
  obterLocalizacao,
  calcularMetaDoLote,
  pesoDoSaco,
} from '@/features/field/lib/rotaCampo';
import { buscarDadosDoCampo, contextoCacheCampo } from '@/features/field/services/dadosCampo';
import { getCachedData } from '@/lib/CacheEngine';

// ─── Builder encadeável do supabase-js (select().eq().in()... → { data, error }) ───

type Resultado = { data: unknown; error: { message: string } | null };

interface Builder {
  chamadas: [string, unknown[]][];
  [metodo: string]: unknown;
}

function criarBuilder(resultado: Resultado) {
  const chamadas: [string, unknown[]][] = [];
  const b: Record<string, unknown> = { chamadas };
  for (const m of ['select', 'eq', 'in', 'is', 'order', 'gte', 'lte', 'filter', 'range']) {
    b[m] = vi.fn((...args: unknown[]) => {
      chamadas.push([m, args]);
      return b;
    });
  }
  b.single = vi.fn(() => Promise.resolve(resultado));
  b.then = (res: (v: Resultado) => unknown, rej?: (e: unknown) => unknown) =>
    Promise.resolve(resultado).then(res, rej);
  return b as unknown as Builder;
}

function lote(parcial: Partial<Lot>): Lot {
  return {
    id: 'l',
    farm_id: 'farm-1',
    name: 'Lote',
    pasture_id: 'p1',
    supplement_id: 's1',
    animal_count: 100,
    arquivado_em: null,
    ...parcial,
  };
}

// =============================================================================
// Regras puras
// =============================================================================

describe('lotesDaRotaDeCampo — só ativos, com pasto, um por pasto', () => {
  it('tira arquivado, sem pasto, de pasto desconhecido e duplicado (fica o mais recente)', () => {
    const lots = [
      lote({ id: 'ativo-p1-antigo', pasture_id: 'p1', created_at: '2026-01-01' }),
      lote({ id: 'ativo-p1-novo', pasture_id: 'p1', created_at: '2026-06-01' }),
      lote({ id: 'arquivado-p2', pasture_id: 'p2', arquivado_em: '2026-05-01' }),
      lote({ id: 'ativo-p2', pasture_id: 'p2' }),
      lote({ id: 'sem-pasto', pasture_id: null }),
      lote({ id: 'pasto-de-outro-retiro', pasture_id: 'p9' }),
    ];
    const ids = lotesDaRotaDeCampo(lots, [{ id: 'p1' }, { id: 'p2' }]).map((l) => l.id).sort();
    expect(ids).toEqual(['ativo-p1-novo', 'ativo-p2']);
  });
});

describe('meta do lote e peso do saco', () => {
  it('não chuta 30 kg quando a fazenda não carregou', () => {
    expect(pesoDoSaco(null)).toBeNull();
    expect(pesoDoSaco({ bag_weight_kg: 0 })).toBeNull();
    expect(pesoDoSaco({ bag_weight_kg: 25 })).toBe(25);
    const meta = calcularMetaDoLote(lote({}), [{ id: 's1', consumption_g_day: 100 }], null);
    expect(meta).toEqual({ bags: 0, kg: 70 });
    expect(calcularMetaDoLote(lote({}), [{ id: 's1', consumption_g_day: 100 }], 25).bags).toBe(3);
  });
});

describe('montarStatusEntregas — pendente de envio x enviado', () => {
  it('distingue fila local, servidor e falha; servidor ganha', () => {
    const dia = '2026-07-24';
    const noDia = new Date('2026-07-24T12:00:00').toISOString();
    const status = montarStatusEntregas({
      diaISO: dia,
      pendentes: [
        { lot_id: 'so-no-aparelho', delivery_date: noDia },
        { lot_id: 'no-aparelho-e-no-servidor', delivery_date: noDia },
        { lot_id: 'outro-dia', delivery_date: new Date('2026-07-20T12:00:00').toISOString() },
      ],
      falhas: [{ lot_id: 'recusado', delivery_date: noDia }],
      enviados: ['no-aparelho-e-no-servidor', 'de-outro-tratador'],
    });
    expect(status.get('so-no-aparelho')).toBe('pendente');
    expect(status.get('no-aparelho-e-no-servidor')).toBe('enviado');
    expect(status.get('de-outro-tratador')).toBe('enviado');
    expect(status.get('recusado')).toBe('falhou');
    expect(status.has('outro-dia')).toBe(false);
  });
});

describe('obterLocalizacao — GPS com timeout', () => {
  afterEach(() => vi.useRealTimers());

  it('resolve null se a permissão nunca responder', async () => {
    vi.useFakeTimers();
    const geo = { getCurrentPosition: vi.fn() } as unknown as Geolocation;
    const promessa = obterLocalizacao(5000, geo);
    vi.advanceTimersByTime(5001);
    await expect(promessa).resolves.toBeNull();
  });

  it('resolve a posição quando o GPS responde', async () => {
    const geo = {
      getCurrentPosition: (ok: PositionCallback) =>
        ok({ coords: { latitude: -15, longitude: -56 } } as GeolocationPosition),
    } as unknown as Geolocation;
    await expect(obterLocalizacao(5000, geo)).resolves.toEqual({ latitude: -15, longitude: -56 });
  });
});

// =============================================================================
// Busca dos dados do campo (filtro de lotes do capataz)
// =============================================================================

describe('buscarDadosDoCampo — capataz', () => {
  beforeEach(() => resetIdbStore());

  const capataz = { id: 'u1', role: 'foreman' as const, farm_id: 'farm-1', retiro_ids: ['r1'] };

  function montar(overrides: Partial<Record<string, Resultado>> = {}) {
    const builders = {
      farms: criarBuilder({ data: { id: 'farm-1', bag_weight_kg: 25 }, error: null }),
      retiros: criarBuilder({ data: [{ id: 'r1', name: 'R1', farm_id: 'farm-1' }], error: null }),
      pastures: criarBuilder({
        data: [
          { id: 'p1', retiro_id: 'r1', name: 'P1' },
          { id: 'p2', retiro_id: 'r1', name: 'P2' },
        ],
        error: null,
      }),
      supplements: criarBuilder({ data: [{ id: 's1', consumption_g_day: 100 }], error: null }),
      lots: criarBuilder({
        data: [lote({ id: 'l1', pasture_id: 'p1' }), lote({ id: 'l2', pasture_id: 'p2' })],
        error: null,
      }),
    } as Record<string, ReturnType<typeof criarBuilder>>;
    for (const [tabela, resultado] of Object.entries(overrides)) {
      builders[tabela] = criarBuilder(resultado!);
    }
    mockSupabase.from.mockImplementation((tabela: string) => builders[tabela]);
    return builders;
  }

  it('filtra lotes pelos IDs dos pastos já carregados (sem query builder dentro do filtro)', async () => {
    const builders = montar();
    const { dados, erros } = await buscarDadosDoCampo('farm-1', capataz);

    expect(erros).toEqual({});
    const chamadasLots = builders.lots.chamadas;
    expect(chamadasLots).toContainEqual(['in', ['pasture_id', ['p1', 'p2']]]);
    expect(chamadasLots).toContainEqual(['is', ['arquivado_em', null]]);
    expect(chamadasLots.some(([m]) => m === 'filter')).toBe(false);
    expect(dados.lots?.map((l) => l.id)).toEqual(['l1', 'l2']);

    // Cache por fazenda + usuário, sem expiração
    const ctx = contextoCacheCampo('farm-1', 'u1');
    expect(await getCachedData('lots', ctx)).toHaveLength(2);
    expect(await getCachedData('farm', ctx)).toMatchObject({ bag_weight_kg: 25 });
    expect(await getCachedData('farm')).toBeNull();
  });

  it('erro numa consulta é reportado e não sobrescreve o cache daquele dado', async () => {
    montar({ supplements: { data: null, error: { message: 'boom' } } });
    const { dados, erros } = await buscarDadosDoCampo('farm-1', capataz);
    expect(erros.supplements).toBe('boom');
    expect(dados.supplements).toBeUndefined();
    expect(await getCachedData('supplements', contextoCacheCampo('farm-1', 'u1'))).toBeNull();
  });

  it('se os pastos falharem, não busca lotes sem filtro', async () => {
    const builders = montar({ pastures: { data: null, error: { message: 'pastos falharam' } } });
    const { erros } = await buscarDadosDoCampo('farm-1', capataz);
    expect(erros.pastures).toBe('pastos falharam');
    expect(erros.lots).toBeTruthy();
    expect(builders.lots.chamadas).toHaveLength(0);
  });
});

// =============================================================================
// Hook: ordem resetForm → meta, e bloqueio sem peso do saco
// =============================================================================

const dadosCampoMock = vi.hoisted(() => ({
  lerDadosDoCampoEmCache: vi.fn(),
  buscarDadosDoCampo: vi.fn(),
}));

vi.mock('@/features/field/services/dadosCampo', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/features/field/services/dadosCampo')>();
  return {
    ...original,
    lerDadosDoCampoEmCache: (...args: Parameters<typeof original.lerDadosDoCampoEmCache>) =>
      dadosCampoMock.lerDadosDoCampoEmCache.getMockImplementation()
        ? dadosCampoMock.lerDadosDoCampoEmCache(...args)
        : original.lerDadosDoCampoEmCache(...args),
    buscarDadosDoCampo: (...args: Parameters<typeof original.buscarDadosDoCampo>) =>
      dadosCampoMock.buscarDadosDoCampo.getMockImplementation()
        ? dadosCampoMock.buscarDadosDoCampo(...args)
        : original.buscarDadosDoCampo(...args),
  };
});

import { useFieldMode, AVISO_SEM_PESO_SACO } from '@/features/field/hooks/useFieldMode';
import { outboxFalsa } from './outbox/outboxFalsaCampoETransferencia';
import { ErroOutboxCheia, ErroSemEspaco } from '@/lib/outbox/erros';
import type { PayloadAbastecimento } from '@/lib/outbox/executores/campoETransferencia';

describe('useFieldMode', () => {
  const perfil: Profile = {
    id: 'u1',
    farm_id: 'farm-1',
    role: 'supplementer',
    full_name: 'Tratador',
    created_at: '2026-01-01',
  };
  const lote1 = lote({ id: 'l1', pasture_id: 'p1' });

  function dados(bagWeight: number | null) {
    return {
      farm: { id: 'farm-1', name: 'F', owner_id: 'o', bag_weight_kg: bagWeight, vehicle_capacity_kg: 0, created_at: '' },
      retiros: [{ id: 'r1', farm_id: 'farm-1', name: 'R1' }],
      pastures: [{ id: 'p1', retiro_id: 'r1', name: 'P1', geometry: null, capacity: 0 }],
      supplements: [{ id: 's1', farm_id: 'farm-1', name: 'Sal', consumption_g_day: 100 }],
      lots: [lote1],
    };
  }

  beforeEach(() => {
    resetIdbStore();
    outboxFalsa.resetar();
    mockSupabase.from.mockImplementation(() => criarBuilder({ data: [], error: null }));
  });

  afterEach(() => {
    dadosCampoMock.lerDadosDoCampoEmCache.mockReset();
    dadosCampoMock.buscarDadosDoCampo.mockReset();
    Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true });
  });

  /** Abre a rota, escolhe o lote 1 e preenche 2 sacos no cocho. */
  async function prepararLancamento() {
    dadosCampoMock.lerDadosDoCampoEmCache.mockImplementation(async () => ({ dados: dados(25), salvoEm: null }));
    dadosCampoMock.buscarDadosDoCampo.mockImplementation(async () => ({ dados: dados(25), erros: {} }));
    const hook = renderHook(() => useFieldMode(perfil));
    const { result } = hook;
    await waitFor(() => expect(result.current.state.pesoSaco).toBe(25));
    act(() => {
      result.current.actions.handleSelectRetiro(dados(25).retiros[0]);
      result.current.actions.handleStartRoute();
    });
    act(() => result.current.actions.handleSelectLot(lote1));
    act(() => {
      result.current.actions.setCochoQuality('good');
      result.current.actions.setCochoBagsAdded(2);
    });
    return hook;
  }

  it('salva SEMPRE pela outbox (mesmo online), com quem entregou e o pasto do efeito otimista', async () => {
    const { result } = await prepararLancamento();
    await act(async () => {
      await result.current.actions.handleSaveFulfillment();
    });

    const [item] = outboxFalsa.lista();
    expect(item.tipo).toBe('abastecimento');
    expect(item.usuarioId).toBe('u1');
    expect(item.farmId).toBe('farm-1');
    expect(item.payload as PayloadAbastecimento).toMatchObject({
      lot_id: 'l1',
      amount_delivered_kg: 50,
      cocho_bags_added: 2,
      cocho_quality: 'good',
      delivered_by: 'u1',
      pasture_id: 'p1',
      pasto_nome: 'P1',
    });
    expect(toast.success).toHaveBeenCalledWith('Salvo');
    expect(result.current.state.selectedLot).toBeNull();
    await waitFor(() => expect(result.current.state.statusEntregas.get('l1')).toBe('pendente'));
    await waitFor(() => expect(result.current.state.pendentesEnvio).toBe(1));
  });

  it('offline: avisa que será enviado quando houver internet', async () => {
    const { result } = await prepararLancamento();
    Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true });
    await act(async () => {
      await result.current.actions.handleSaveFulfillment();
    });
    expect(outboxFalsa.lista()).toHaveLength(1);
    expect(toast.success).toHaveBeenCalledWith('Salvo. Será enviado assim que houver internet.');
  });

  it.each([
    ['outbox cheia', new ErroOutboxCheia(5000)],
    ['sem espaço', new ErroSemEspaco()],
  ])('%s: mostra a mensagem e NÃO limpa o formulário (nada some sem aviso)', async (_n, erro) => {
    const { result } = await prepararLancamento();
    outboxFalsa.falharAoGravar(erro);
    await act(async () => {
      await result.current.actions.handleSaveFulfillment();
    });
    expect(toast.error).toHaveBeenCalledWith(erro.message);
    expect(toast.success).not.toHaveBeenCalled();
    expect(result.current.state.selectedLot?.id).toBe('l1');
    expect(result.current.state.cochoBagsAdded).toBe(2);
  });

  it('abastecimento recusado pelo servidor aparece como falha no lote e na contagem', async () => {
    const { result } = await prepararLancamento();
    await act(async () => {
      await result.current.actions.handleSaveFulfillment();
    });
    mockSupabase.from.mockImplementation(() => ({
      ...criarBuilder({ data: [], error: null }),
      insert: vi.fn().mockResolvedValue({ error: { code: '23503', message: 'violates foreign key' } }),
    }));
    await act(async () => {
      await result.current.actions.handleForceSync();
    });
    await waitFor(() => expect(result.current.state.statusEntregas.get('l1')).toBe('falhou'));
    await waitFor(() => expect(result.current.state.falhasEnvio).toBe(1));
    expect(result.current.state.pendentesEnvio).toBe(0);
    expect(toast.info).toHaveBeenCalledWith(
      'Nenhum registro foi enviado agora. Eles continuam guardados no aparelho.',
    );
  });

  it('"enviar agora" conta o que subiu', async () => {
    const { result } = await prepararLancamento();
    await act(async () => {
      await result.current.actions.handleSaveFulfillment();
    });
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockSupabase.from.mockImplementation(() => ({ ...criarBuilder({ data: [], error: null }), insert }));
    await act(async () => {
      await result.current.actions.handleForceSync();
    });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ lot_id: 'l1', delivered_by: 'u1' }));
    expect(outboxFalsa.lista()).toHaveLength(0);
    expect(toast.success).toHaveBeenCalledWith('1 registro enviado!');
  });

  it('ao escolher o lote, a meta de sacos é sugerida DEPOIS de limpar o formulário', async () => {
    dadosCampoMock.lerDadosDoCampoEmCache.mockImplementation(async () => ({ dados: dados(25), salvoEm: null }));
    dadosCampoMock.buscarDadosDoCampo.mockImplementation(async () => ({ dados: dados(25), erros: {} }));

    const { result } = renderHook(() => useFieldMode(perfil));
    await waitFor(() => expect(result.current.state.pesoSaco).toBe(25));

    act(() => result.current.actions.setCochoBagsAdded(9));
    act(() => result.current.actions.handleSelectLot(lote1));

    // 100 cab × 100 g × 7 dias = 70 kg → 3 sacos de 25 kg (antes ficava 0)
    expect(result.current.state.cochoBagsAdded).toBe(3);
    expect(result.current.state.selectedLot?.id).toBe('l1');
  });

  it('bloqueia o salvamento enquanto o peso do saco não carregou', async () => {
    dadosCampoMock.lerDadosDoCampoEmCache.mockImplementation(async () => ({ dados: dados(null), salvoEm: null }));
    dadosCampoMock.buscarDadosDoCampo.mockImplementation(async () => ({ dados: dados(null), erros: {} }));

    const { result } = renderHook(() => useFieldMode(perfil));
    await waitFor(() => expect(result.current.state.lots).toHaveLength(1));

    act(() => {
      result.current.actions.handleSelectRetiro(dados(null).retiros[0]);
      result.current.actions.handleStartRoute();
    });
    act(() => result.current.actions.handleSelectLot(lote1));
    act(() => {
      result.current.actions.setCochoQuality('good');
      result.current.actions.setCochoBagsAdded(2);
    });
    await act(async () => {
      await result.current.actions.handleSaveFulfillment();
    });

    expect(toast.error).toHaveBeenCalledWith(AVISO_SEM_PESO_SACO);
    expect(outboxFalsa.lista()).toHaveLength(0);
    expect(result.current.state.isSaving).toBe(false);
  });
});
