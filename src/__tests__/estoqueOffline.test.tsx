/**
 * Fabricação, Estoque e Fórmulas offline (pacote de campo com a migration 0041).
 *
 * Cenário: pacote gravado no instante T; o relógio anda 3 dias; o aparelho fica
 * offline e o supabase lança erro em qualquer consulta. As telas abrem com os
 * insumos, fórmulas e batidas do aparelho, sem nunca terem sido abertas.
 *
 * Também cobre a transição: enquanto o servidor estiver na 0040, o pacote vem
 * sem as chaves de estoque, é aceito e não apaga o estoque que já está no
 * aparelho; as telas caem no cache antigo.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { resetIdbStore, mockSupabase } from './setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, FAZENDA_B, ADMIN_A } from './helpers/bancoLocalDeTeste';
import { escopoDe, gravarPacote, lerMeta, lerTabela, pacoteTemConjunto } from '@/lib/bancoLocal';
import { cacheOfflineData } from '@/lib/CacheEngine';
import { supplementsService } from '@/features/supplements/services/supplementsService';
import {
  lerBatidasLocais,
  lerFormulaLocal,
  lerInsumosDaBatidaLocal,
  lerInsumosLocais,
} from '@/features/supplements/lib/estoqueLocal';
import { FabricacaoPage } from '@/features/supplements/components/FabricacaoPage';
import { EstoquePage } from '@/features/supplements/components/EstoquePage';
import { SupplementsPage } from '@/features/supplements/components/SupplementsPage';
import type { Profile } from '@/types';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

const ADMIN_B = 'admin-b';
const T = new Date('2026-11-10T12:00:00Z');
const TRES_DIAS = 3 * 24 * 60 * 60 * 1000;
const id = (farmId: string, s: string) => `${farmId}:${s}`;

function definirOnline(valor: boolean) {
  Object.defineProperty(navigator, 'onLine', { get: () => valor, configurable: true });
}

function servidorLancaErro() {
  mockSupabase.from.mockImplementation(() => {
    throw new Error('Failed to fetch');
  });
  mockSupabase.rpc.mockImplementation(() => {
    throw new Error('Failed to fetch');
  });
}

function perfil(farmId: string, userId: string, role: Profile['role'] = 'admin'): Profile {
  return { id: userId, farm_id: farmId, role, full_name: 'Usuário Logado', created_at: T.toISOString() };
}

/** Conjuntos de estoque da 0041 para uma fazenda (nomes levam a fazenda para checar isolamento). */
function estoqueDa(farmId: string) {
  const sufixo = farmId === FAZENDA_A ? '' : ' (B)';
  return {
    supplement_ingredients: [
      { id: id(farmId, 'ins-ureia'), farm_id: farmId, name: `Ureia${sufixo}`, unit: 'kg', unit_cost: 3000, current_stock: 500, min_stock: 100 },
      { id: id(farmId, 'ins-milho'), farm_id: farmId, name: `Milho${sufixo}`, unit: 'kg', unit_cost: 1200, current_stock: 80, min_stock: 200 },
    ],
    supplement_formulas: [
      { id: id(farmId, 'form-1'), supplement_id: id(farmId, 'sup-1'), ingredient_id: id(farmId, 'ins-milho'), grams_per_head_day: 75, inclusion_pct: 75 },
      { id: id(farmId, 'form-2'), supplement_id: id(farmId, 'sup-1'), ingredient_id: id(farmId, 'ins-ureia'), grams_per_head_day: 25, inclusion_pct: 25 },
    ],
    supplement_batches: [
      { id: id(farmId, 'bat-velha'), farm_id: farmId, supplement_id: id(farmId, 'sup-1'), batch_name: `Batida de outubro${sufixo}`, batch_date: '2026-10-01', total_cost: 10, bags_produced: 3, bag_weight_kg: 30, notes: null, created_by: null },
      { id: id(farmId, 'bat-nova'), farm_id: farmId, supplement_id: id(farmId, 'sup-1'), batch_name: `Batida de novembro${sufixo}`, batch_date: '2026-11-08', total_cost: 20, bags_produced: 6, bag_weight_kg: 30, notes: null, created_by: null },
    ],
    supplement_batch_ingredients: [
      { id: id(farmId, 'bi-1'), batch_id: id(farmId, 'bat-nova'), ingredient_id: id(farmId, 'ins-milho'), quantity_used: 135, unit_cost_at_time: 1200 },
      { id: id(farmId, 'bi-2'), batch_id: id(farmId, 'bat-nova'), ingredient_id: id(farmId, 'ins-ureia'), quantity_used: 45, unit_cost_at_time: 3000 },
      { id: id(farmId, 'bi-3'), batch_id: id(farmId, 'bat-velha'), ingredient_id: id(farmId, 'ins-milho'), quantity_used: 90, unit_cost_at_time: 1100 },
    ],
    estoque_movimentos: [
      { id: id(farmId, 'mov-1'), farm_id: farmId, ingredient_id: id(farmId, 'ins-milho'), tipo: 'batida', quantidade: -135, saldo_apos: 80, observacao: null, batch_id: id(farmId, 'bat-nova'), created_by: null, created_at: '2026-11-08T10:00:00Z' },
    ],
  };
}

function pacoteComEstoque(farmId: string, userId: string) {
  return criarPacoteFalso({ farmId, userId, geradoEm: T.toISOString(), conjuntos: estoqueDa(farmId) });
}

const perfilA = perfil(FAZENDA_A, ADMIN_A);
const escopoA = escopoDe(FAZENDA_A, ADMIN_A);

function renderizar(elemento: React.ReactElement) {
  return render(<MemoryRouter>{elemento}</MemoryRouter>);
}

beforeEach(async () => {
  vi.clearAllMocks();
  resetIdbStore();
  usarBancoLocalDeTeste();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T);
  definirOnline(true);
  await gravarPacote(pacoteComEstoque(FAZENDA_A, ADMIN_A), { farmId: FAZENDA_A, userId: ADMIN_A });
  await gravarPacote(pacoteComEstoque(FAZENDA_B, ADMIN_B), { farmId: FAZENDA_B, userId: ADMIN_B });
  vi.setSystemTime(new Date(T.getTime() + TRES_DIAS));
  definirOnline(false);
  servidorLancaErro();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  definirOnline(true);
});

describe('Banco local: conjuntos de estoque (0041)', () => {
  it('gravarPacote guarda os 5 conjuntos por escopo, com contagens na meta', async () => {
    const meta = await lerMeta(escopoA);
    expect(meta?.contagens).toMatchObject({
      supplement_ingredients: 2,
      supplement_formulas: 2,
      supplement_batches: 2,
      supplement_batch_ingredients: 3,
      estoque_movimentos: 1,
    });
    expect((await lerTabela('estoque_movimentos', escopoA)).map((m) => m.saldo_apos)).toEqual([80]);
    expect(await pacoteTemConjunto(escopoA, 'supplement_batches')).toBe(true);
  });

  it('leituras locais montam os joins e não misturam fazendas', async () => {
    expect((await lerInsumosLocais(escopoA, FAZENDA_A)).map((i) => i.name)).toEqual(['Milho', 'Ureia']);

    const formula = await lerFormulaLocal(escopoA, id(FAZENDA_A, 'sup-1'));
    expect(formula.map((f) => [f.ingredient?.name, f.grams_per_head_day])).toEqual([
      ['Milho', 75],
      ['Ureia', 25],
    ]);

    const batidas = await lerBatidasLocais(escopoA, FAZENDA_A);
    expect(batidas.map((b) => [b.batch_name, b.supplement?.name])).toEqual([
      ['Batida de novembro', 'Proteinado'],
      ['Batida de outubro', 'Proteinado'],
    ]);
    expect(await lerBatidasLocais(escopoA, FAZENDA_A, 1)).toHaveLength(1);

    const usados = await lerInsumosDaBatidaLocal(escopoA, id(FAZENDA_A, 'bat-nova'));
    expect(usados.map((u) => [u.ingredient?.name, u.quantity_used])).toEqual([
      ['Milho', 135],
      ['Ureia', 45],
    ]);

    // Escopo da fazenda B nunca enxerga as linhas da A (e vice-versa)
    const escopoB = escopoDe(FAZENDA_B, ADMIN_B);
    expect((await lerInsumosLocais(escopoB, FAZENDA_B)).map((i) => i.name)).toEqual(['Milho (B)', 'Ureia (B)']);
    expect(await lerFormulaLocal(escopoB, id(FAZENDA_A, 'sup-1'))).toEqual([]);
    expect(await lerInsumosLocais(escopoDe(FAZENDA_A, 'outro-usuario'), FAZENDA_A)).toEqual([]);
  });

  it('pacote sem as chaves de estoque (servidor na 0040) é aceito e não apaga o estoque do aparelho', async () => {
    const semEstoque = criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A, geradoEm: new Date().toISOString() });
    for (const chave of ['supplement_ingredients', 'supplement_formulas', 'supplement_batches', 'supplement_batch_ingredients', 'estoque_movimentos']) {
      delete (semEstoque as Record<string, unknown>)[chave];
    }
    await gravarPacote(semEstoque, { farmId: FAZENDA_A, userId: ADMIN_A });

    expect(await lerTabela('supplement_ingredients', escopoA)).toHaveLength(2);
    expect(await lerTabela('supplement_batch_ingredients', escopoA)).toHaveLength(3);
    const meta = await lerMeta(escopoA);
    expect(meta?.contagens.supplement_formulas).toBe(2); // a contagem anterior continua valendo
    expect(meta?.contagens.lots).toBe(3);
  });

  it('pacote com estoque vazio troca o que havia (a fazenda não tem mais linhas)', async () => {
    await gravarPacote(
      criarPacoteFalso({
        farmId: FAZENDA_A,
        userId: ADMIN_A,
        conjuntos: { supplement_ingredients: [], supplement_formulas: [], supplement_batches: [], supplement_batch_ingredients: [], estoque_movimentos: [] },
      }),
      { farmId: FAZENDA_A, userId: ADMIN_A },
    );
    expect(await lerTabela('supplement_ingredients', escopoA)).toEqual([]);
    expect(await pacoteTemConjunto(escopoA, 'supplement_ingredients')).toBe(true);
    // A fazenda B não muda
    expect(await lerTabela('supplement_ingredients', escopoDe(FAZENDA_B, ADMIN_B))).toHaveLength(2);
  });
});

describe('supplementsService.lerFormula', () => {
  it('offline: lê a fórmula do aparelho, com os insumos', async () => {
    const r = await supplementsService.lerFormula(id(FAZENDA_A, 'sup-1'), { escopo: escopoA });
    expect(r?.origem).toBe('local');
    expect(r?.linhas.map((f) => f.ingredient?.name)).toEqual(['Milho', 'Ureia']);
  });

  it('sem fórmulas no pacote (servidor na 0040): cai no cache antigo; sem cache, null (não "fórmula vazia")', async () => {
    usarBancoLocalDeTeste();
    await gravarPacote(
      (() => {
        const p = criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A });
        delete (p as Record<string, unknown>).supplement_formulas;
        return p;
      })(),
      { farmId: FAZENDA_A, userId: ADMIN_A },
    );
    expect(await supplementsService.lerFormula(id(FAZENDA_A, 'sup-1'), { escopo: escopoA, chaveCacheAntigo: 'formula_x' })).toBeNull();

    await cacheOfflineData('formula_x', [{ id: 'f', supplement_id: 'x', ingredient_id: 'i', grams_per_head_day: 10, inclusion_pct: 100 }]);
    const r = await supplementsService.lerFormula(id(FAZENDA_A, 'sup-1'), { escopo: escopoA, chaveCacheAntigo: 'formula_x' });
    expect(r?.origem).toBe('cache');
    expect(r?.linhas).toHaveLength(1);
  });
});

describe('Telas abrem offline 3 dias depois, sem nunca terem sido abertas', () => {
  it('Fabricação: insumos com o saldo e a fórmula do suplemento vêm do aparelho', async () => {
    renderizar(<FabricacaoPage profile={perfilA} />);

    // Estoque atual (lista de insumos do aparelho)
    expect(await screen.findByText('Milho')).toBeInTheDocument();
    expect(screen.getByText('Ureia')).toBeInTheDocument();
    expect(screen.queryByText('Milho (B)')).not.toBeInTheDocument();

    // Escolher o suplemento carrega a fórmula do aparelho
    const select = await screen.findByDisplayValue('Selecionar...');
    await waitFor(() => expect(screen.getByRole('option', { name: 'Proteinado' })).toBeInTheDocument());
    fireEvent.change(select, { target: { value: id(FAZENDA_A, 'sup-1') } });
    const { toast } = await import('sonner');
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Fórmula carregada — ajuste os kgs desejados'));
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('Estoque: batidas com suplemento e insumos usados, e a aba de insumos', async () => {
    renderizar(<EstoquePage profile={perfilA} />);

    expect(await screen.findByText('Batida de novembro')).toBeInTheDocument();
    expect(screen.getByText('Batida de outubro')).toBeInTheDocument();
    expect(screen.getAllByText('Proteinado').length).toBeGreaterThan(0);
    expect(await screen.findByText(/Milho: 135 kg/)).toBeInTheDocument();
    expect(screen.getByText(/Ureia: 45 kg/)).toBeInTheDocument();
    expect(screen.queryByText('Batida de novembro (B)')).not.toBeInTheDocument();
  });

  it('Suplementos: o diálogo de fórmula abre com os ingredientes do aparelho', async () => {
    renderizar(<SupplementsPage profile={perfilA} />);
    fireEvent.click(await screen.findByRole('button', { name: /Fórmula/ }));

    expect(await screen.findByText('Milho')).toBeInTheDocument();
    expect(screen.getByText('Ureia')).toBeInTheDocument();
    const { toast } = await import('sonner');
    expect(toast.error).not.toHaveBeenCalled();
  });
});
