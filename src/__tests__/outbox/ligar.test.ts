/**
 * Ligação da outbox no app (`ligar.ts`) e a migração de TODAS as filas antigas
 * de ponta a ponta.
 *
 * 1. `registrarTudo()` registra um executor para cada tipo de `TIPOS_OPERACAO`
 *    (inclusive `confinamento` e `reposicao`, que nas filas antigas nunca
 *    subiam) e migradores para todas as chaves antigas.
 * 2. Ponta a ponta: as filas antigas (IndexedDB via idb-keyval e o
 *    localStorage) viram itens da outbox, ficam vazias e, ao processar com os
 *    executores reais (Supabase simulado), nada é enviado duas vezes — nem se
 *    a migração rodar de novo com as mesmas filas.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetIdbStore, store } from '../setup';

const registrados = vi.hoisted(() => ({
  executores: [] as Array<{ tipo: string }>,
  migradores: [] as Array<{ nome: string }>,
}));

vi.mock('@/lib/outbox', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/outbox')>();
  return {
    ...original,
    registrarExecutores: vi.fn((lista: Array<{ tipo: string }>) => registrados.executores.push(...lista)),
    registrarMigradores: vi.fn((lista: Array<{ nome: string }>) => registrados.migradores.push(...lista)),
    iniciarOutbox: vi.fn(() => () => {}),
  };
});

import { registrarTudo } from '@/lib/outbox/ligar';
import { TIPOS_OPERACAO as TODOS_OS_TIPOS } from '@/lib/outbox/tipos';

// `lote_ajustar_quantidade` nasce só do LotForm (nunca das filas antigas): fora da migração.
const TIPOS_OPERACAO = TODOS_OS_TIPOS.filter((t) => t !== 'lote_ajustar_quantidade');
import type { Outbox } from '@/lib/outbox/processador';
import { migradoresReais, montarOutboxDeTeste, simularSupabase, type Execucao } from './outboxDeTeste';

const CHAVES_IDB = [
  'pending_distributions_queue',
  'transfer_sync_queue',
  'pending_deaths_queue',
  'pending_batches_queue',
  'batch_conflicts_queue',
  'pending_confinements_queue',
  'pending_replacements_queue',
] as const;
const CHAVE_LOCALSTORAGE = 'hermes_offline_queue';

// ─── 1. registrarTudo ──────────────────────────────────────────────────────

describe('registrarTudo', () => {
  it('registra exatamente um executor por tipo de TIPOS_OPERACAO e migradores para todas as filas antigas', () => {
    registrarTudo();
    registrarTudo(); // idempotente

    const tipos = registrados.executores.map((e) => e.tipo);
    expect([...tipos].sort()).toEqual([...TODOS_OS_TIPOS].sort());
    expect(new Set(tipos).size).toBe(tipos.length);
    expect(tipos).toContain('confinamento');
    expect(tipos).toContain('reposicao');

    const nomes = registrados.migradores.map((m) => m.nome);
    for (const chave of CHAVES_IDB) {
      expect(nomes.some((n) => n.includes(chave))).toBe(true);
    }
    // A fila genérica tem dois donos: rebanho (lot, birth) e suplementos/confinamento/reposição.
    expect(nomes.filter((n) => n.includes(CHAVE_LOCALSTORAGE))).toHaveLength(2);
  });
});

// ─── 2. Ponta a ponta ──────────────────────────────────────────────────────

const CRIADO = '2026-11-15T08:00:00.000Z';

function popularFilasAntigas() {
  store.set('pending_distributions_queue', [
    {
      id: 'dist-1', lot_id: 'lote-a', amount_delivered_kg: 50, delivery_date: '2026-11-15T07:00:00.000Z',
      cocho_quality: 'good', has_reservoir: false, cocho_bags_added: 2, delivered_by: 'peao-1',
      farm_id: 'farm-1', retryCount: 3, syncError: 'Failed to fetch', createdAt: '2026-11-15T07:00:00.000Z',
    },
    {
      id: 'dist-2', lot_id: 'lote-b', amount_delivered_kg: 30, delivery_date: '2026-11-15T07:10:00.000Z',
      cocho_quality: 'good', has_reservoir: false, cocho_bags_added: 1, delivered_by: 'peao-1',
      farm_id: 'farm-1', retryCount: 0, createdAt: '2026-11-15T07:10:00.000Z',
    },
  ]);
  store.set('transfer_sync_queue', [
    {
      id: 'fila-tr-1', tipo: 'transferencia',
      payload: {
        id: 'tr-1', pasture_origem_id: 'pasto-a', pasture_origem_nome: 'Pasto A', farm_id: 'farm-1',
        tipo: 'total', quantidade_total: 5,
        destinos: [{ pasture_destino_id: 'pasto-b', pasture_destino_nome: 'Pasto B', quantidade: 5 }],
        usuario_id: 'peao-1', usuario_nome: 'Peão', lote_origem_id: 'lote-a', status: 'pendente',
        created_at: '2026-11-15T07:20:00.000Z',
      },
      tentativas: 0, max_tentativas: 5, created_at: '2026-11-15T07:20:00.000Z', updated_at: '2026-11-15T07:20:00.000Z',
    },
  ]);
  store.set('pending_deaths_queue', [
    {
      id: 'morte-local', farm_id: 'farm-1',
      input: { lot_id: 'lote-a', quantity: 1, death_date: '2026-11-15', cause: 'doenca', idempotency_key: 'chave-morte' },
      registered_by: 'peao-1', registered_by_name: 'Peão', idempotency_key: 'chave-morte',
      retryCount: 1, createdAt: '2026-11-15T07:30:00.000Z',
    },
  ]);
  const batida = {
    farm_id: 'farm-1', supplement_id: 'supp-1', batch_name: 'Batida 7', batch_date: '2026-11-15',
    total_cost: 100, bags_produced: 4, bag_weight_kg: 25, notes: null, created_by: 'peao-1',
    ingredients: [{ ingredient_id: 'ing-1', quantity_used: 100, unit_cost_at_time: 1000 }],
  };
  store.set('pending_batches_queue', [{ id: 'batida-1', data: batida, createdAt: '2026-11-15T07:40:00.000Z' }]);
  store.set('batch_conflicts_queue', [
    { id: 'batida-2', data: batida, motivo: 'Estoque insuficiente.', codigo: 'ESTOQUE_INSUFICIENTE', createdAt: '2026-11-15T07:41:00.000Z' },
  ]);
  const periodo = (id: string, mes: number, createdAt: string) => ({
    id, farm_id: 'farm-1', retiro_id: 'ret-1', year: 2026, month: mes, num_animals: 40, retryCount: 2, createdAt,
  });
  for (const [chave, prefixo] of [
    ['pending_confinements_queue', 'conf'],
    ['pending_replacements_queue', 'rep'],
  ] as const) {
    store.set(chave, [periodo(`${prefixo}-1`, 1, '2026-11-15T07:50:00.000Z')]);
    store.set(`${chave}_falhas`, [
      { item: periodo(`${prefixo}-2`, 2, '2026-11-15T07:51:00.000Z'), motivo: 'Sem permissão.', codigo: '42501' },
    ]);
    store.set(`${chave}_schedule`, Date.now() + 1000);
  }

  localStorage.setItem(
    CHAVE_LOCALSTORAGE,
    JSON.stringify([
      { id: 'op-lote-novo', entity: 'lot', action: 'upsert', createdAt: CRIADO, retryCount: 0,
        payload: { id: 'lote-novo', farm_id: 'farm-1', name: 'Recria', pasture_id: 'pasto-1', animal_count: 30 } },
      { id: 'op-lote-edit', entity: 'lot', action: 'upsert', createdAt: '2026-11-15T08:01:00.000Z', retryCount: 2,
        payload: { _modo: 'update', id: 'lote-1', farm_id: 'farm-1', name: 'Engorda', animal_count: 99 } },
      { id: 'op-lote-del', entity: 'lot', action: 'delete', createdAt: '2026-11-15T08:02:00.000Z', retryCount: 0,
        payload: { id: 'lote-2', farm_id: 'farm-1', motivo: 'Vendido', zerar_animais: true } },
      { id: 'op-birth', entity: 'birth', action: 'upsert', createdAt: '2026-11-15T08:03:00.000Z', retryCount: 0,
        payload: {
          id: 'nasc-local', farm_id: 'farm-1', idempotency_key: 'chave-nasc', registered_by: 'peao-1',
          registered_by_name: 'Peão', createdAt: '2026-11-15T08:03:00.000Z',
          input: { pasture_id: 'pasto-1', birth_date: '2026-11-15', idempotency_key: 'chave-nasc',
            details: [{ breed_id: 'raca-1', sex: 'macho', quantity: 2 }] },
        } },
      { id: 'op-birth-del', entity: 'birth', action: 'delete', createdAt: '2026-11-15T08:04:00.000Z', retryCount: 0,
        payload: { id: 'nasc-servidor', farm_id: 'farm-1' } },
      { id: 'op-sup', entity: 'supplement', action: 'upsert', createdAt: '2026-11-15T08:05:00.000Z', retryCount: 0,
        payload: { id: 'sup-novo', farm_id: 'farm-1', name: 'Sal proteinado', consumption_g_day: 300 } },
      { id: 'op-sup-del', entity: 'supplement', action: 'delete', createdAt: '2026-11-15T08:06:00.000Z', retryCount: 0,
        payload: { id: 'sup-velho' } },
      { id: 'op-conf', entity: 'confinement', action: 'upsert', createdAt: '2026-11-15T08:07:00.000Z', retryCount: 0,
        payload: { id: 'conf-3', farm_id: 'farm-1', retiro_id: 'ret-1', year: 2026, month: 3, num_animals: 10 } },
      { id: 'op-rep-del', entity: 'replacement', action: 'delete', createdAt: '2026-11-15T08:08:00.000Z', retryCount: 0,
        payload: { id: 'rep-velho' } },
    ]),
  );
}

/** Quantos itens as filas acima viram e quantos deles chegam em `falhou`. */
const TOTAL_MIGRADO = 2 + 1 + 1 + 1 + 1 + 2 + 2 + 9;
const TOTAL_FALHOU = 3; // batch_conflicts_queue + as duas `_falhas`

function chavesAntigasRestantes(): string[] {
  const idb = [...store.keys()].filter((k) => CHAVES_IDB.some((c) => k.startsWith(c)));
  return localStorage.getItem(CHAVE_LOCALSTORAGE) !== null ? [...idb, CHAVE_LOCALSTORAGE] : idb;
}

let pararAtivos: Array<() => void> = [];

function montarOutbox(execucoes: Execucao[]): Outbox {
  return montarOutboxDeTeste({ execucoes, migradores: migradoresReais() }).outbox;
}

describe('migração de todas as filas antigas, de ponta a ponta', () => {
  beforeEach(() => {
    resetIdbStore();
    localStorage.clear();
    pararAtivos = [];
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    pararAtivos.forEach((p) => p());
    vi.restoreAllMocks();
  });

  it('as filas viram itens, ficam vazias, tudo sobe uma vez só e migrar de novo não reenvia nada', async () => {
    popularFilasAntigas();
    const escritas = simularSupabase();
    const execucoes: Execucao[] = [];
    const outbox = montarOutbox(execucoes);

    // Migra antes de enviar: confere o estado logo depois da migração.
    await outbox.migrar();
    expect(chavesAntigasRestantes()).toEqual([]);
    const migrados = await outbox.listarPendencias();
    expect(migrados).toHaveLength(TOTAL_MIGRADO);
    expect(migrados.filter((i) => i.estado === 'falhou')).toHaveLength(TOTAL_FALHOU);
    expect(new Set(migrados.map((i) => i.tipo))).toEqual(new Set(TIPOS_OPERACAO));
    // Ordem do lançamento original preservada.
    const criados = migrados.map((i) => i.criadoEm);
    expect(criados).toEqual([...criados].sort((a, b) => a - b));

    // Liga (recupera, migra de novo — nada a fazer — e processa).
    pararAtivos.push(outbox.iniciar());
    await outbox.pronto();
    await outbox.processarAgora();

    const restantes = await outbox.listarPendencias();
    expect(restantes).toHaveLength(TOTAL_FALHOU);
    expect(restantes.every((i) => i.estado === 'falhou')).toBe(true);

    // Cada item enviado exatamente uma vez, e todos os tipos chegaram ao servidor.
    expect(execucoes).toHaveLength(TOTAL_MIGRADO - TOTAL_FALHOU);
    expect(new Set(execucoes.map((e) => e.id)).size).toBe(execucoes.length);
    expect(escritas).toHaveLength(execucoes.length);
    expect(new Set(execucoes.map((e) => e.tipo))).toEqual(new Set(TIPOS_OPERACAO));
    // Confinamento e reposição (que nas filas antigas nunca subiam) foram gravados.
    expect(escritas.some((e) => e.alvo === 'confinement_data' && e.op === 'upsert')).toBe(true);
    expect(escritas.some((e) => e.alvo === 'replacement_data' && e.op === 'upsert')).toBe(true);
    // As chaves de idempotência antigas foram preservadas.
    expect(escritas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ alvo: 'distributions', chave: 'dist-1' }),
        expect.objectContaining({ alvo: 'executar_transferencia', chave: 'tr-1' }),
        expect.objectContaining({ alvo: 'registrar_morte', chave: 'chave-morte' }),
        expect.objectContaining({ alvo: 'criar_batida', chave: 'batida-1' }),
        expect.objectContaining({ alvo: 'registrar_nascimento', chave: 'chave-nasc' }),
      ]),
    );

    // As filas antigas reaparecem iguais (ex.: cópia antiga restaurada): nada é reenviado.
    popularFilasAntigas();
    await outbox.migrar();
    await outbox.processarAgora();
    expect(execucoes).toHaveLength(TOTAL_MIGRADO - TOTAL_FALHOU);
    expect(await outbox.listarPendencias()).toHaveLength(TOTAL_FALHOU);
  });

  it('sem nada nas filas antigas, migrar não cria itens nem apaga outras chaves', async () => {
    store.set('cache_lotes', [{ id: 'x' }]);
    localStorage.setItem('theme-preference', 'dark');
    const outbox = montarOutbox([]);

    await outbox.migrar();

    expect(await outbox.listarPendencias()).toHaveLength(0);
    expect(store.get('cache_lotes')).toEqual([{ id: 'x' }]);
    expect(localStorage.getItem('theme-preference')).toBe('dark');
  });
});
