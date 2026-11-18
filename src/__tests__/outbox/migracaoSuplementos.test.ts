/**
 * Migração das filas antigas de batidas, confinamento, reposição e da fila
 * genérica (só suplemento/confinamento/reposição) para a outbox.
 *
 * Usa IndexedDB de verdade (fake-indexeddb) com o idb-keyval real — o mesmo
 * armazenamento que batchSync e SyncEngine usavam.
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.unmock('idb-keyval');

import { get, set, clear } from 'idb-keyval';
import {
  CHAVE_FILA_GENERICA,
  idDeterministico,
  migradorBatidasEmConflito,
  migradorBatidasPendentes,
  migradorConfinamentos,
  migradorFilaGenerica,
  migradorReposicoes,
  migradoresSuplementosConfinamentoReposicao,
} from '@/lib/outbox/migracao/suplementosConfinamentoReposicao';
import { executoresSuplementosConfinamentoReposicao } from '@/lib/outbox/executores/suplementosConfinamentoReposicao';
import { mockSupabase } from '../setup';

const batida = {
  farm_id: 'farm-1',
  supplement_id: 'supp-1',
  batch_name: 'Batida 7',
  batch_date: '2026-11-10',
  total_cost: 100,
  bags_produced: 4,
  bag_weight_kg: 25,
  notes: null,
  created_by: 'user-1',
  ingredients: [{ ingredient_id: 'ing-1', quantity_used: 100, unit_cost_at_time: 1000 }],
};

beforeEach(async () => {
  await clear();
  localStorage.clear();
});

describe('batidas (batchSync)', () => {
  it('pending_batches_queue → batida pendente com a MESMA idempotency_key', async () => {
    await set('pending_batches_queue', [
      { id: 'chave-a', data: batida, retryCount: 3, syncError: 'timeout', createdAt: '2026-11-10T10:00:00.000Z' },
    ]);

    const itens = await migradorBatidasPendentes.ler();

    expect(itens).toEqual([
      {
        id: 'chave-a',
        tipo: 'batida',
        payload: batida,
        criadoEm: Date.parse('2026-11-10T10:00:00.000Z'),
        usuarioId: 'user-1',
        farmId: 'farm-1',
      },
    ]);
    // ler() não apaga; limpar() sim.
    expect(await get('pending_batches_queue')).toHaveLength(1);
    await migradorBatidasPendentes.limpar();
    expect(await get('pending_batches_queue')).toBeUndefined();
  });

  it('batida migrada com autor antigo sobe sem intervenção (issue #41): chave antiga e autor viajam, servidor aceita', async () => {
    // Autor antigo (user-1) diferente de quem está logado agora: o executor não confere sessão
    // e a RPC (0046) grava created_by = quem sincroniza e autor_id = autor do payload.
    await set('pending_batches_queue', [
      { id: 'chave-antiga', data: { ...batida, created_by: 'ex-peao' }, createdAt: '2026-11-10T10:00:00.000Z' },
    ]);
    const [migrado] = await migradorBatidasPendentes.ler();
    mockSupabase.rpc.mockReset();
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'BATIDA_CRIADA', batch_id: 'b-1' }, error: null });

    const executor = executoresSuplementosConfinamentoReposicao.find((e) => e.tipo === 'batida')!;
    const item = {
      id: migrado.id, seq: 1, tipo: 'batida', payload: migrado.payload, estado: 'enviando' as const,
      tentativas: 0, proximaTentativa: 0, criadoEm: migrado.criadoEm,
    };
    await expect(executor.executar(migrado.payload, item, { tentativa: 1 })).resolves.toBeUndefined();

    const [nome, params] = mockSupabase.rpc.mock.calls[0];
    expect(nome).toBe('criar_batida');
    expect(params.p_dados.idempotency_key).toBe('chave-antiga');
    expect(params.p_dados.created_by).toBe('ex-peao');
  });

  it('batch_conflicts_queue → batida em falhou com motivo e código', async () => {
    await set('batch_conflicts_queue', [
      {
        id: 'chave-b', data: batida, motivo: 'Estoque insuficiente de MILHO.', codigo: 'ESTOQUE_INSUFICIENTE',
        createdAt: '2026-11-09T08:00:00.000Z', detectadoEm: '2026-11-09T09:00:00.000Z',
      },
    ]);

    const [item] = await migradorBatidasEmConflito.ler();

    expect(item.id).toBe('chave-b');
    expect(item.tipo).toBe('batida');
    expect(item.falhou).toEqual({ mensagem: 'Estoque insuficiente de MILHO.', codigo: 'ESTOQUE_INSUFICIENTE' });
    await migradorBatidasEmConflito.limpar();
    expect(await get('batch_conflicts_queue')).toBeUndefined();
  });

  it('fila vazia, ausente ou corrompida não quebra', async () => {
    expect(await migradorBatidasPendentes.ler()).toEqual([]);
    await set('pending_batches_queue', { nao: 'é lista' });
    expect(await migradorBatidasPendentes.ler()).toEqual([]);
  });
});

describe.each([
  ['pending_confinements_queue', 'confinamento', migradorConfinamentos],
  ['pending_replacements_queue', 'reposicao', migradorReposicoes],
] as const)('%s (SyncEngine)', (chave, tipo, migrador) => {
  const registro = (id: string, mes: number, createdAt: string) => ({
    id, farm_id: 'farm-1', retiro_id: 'ret-1', year: 2026, month: mes, num_animals: 40,
    retryCount: 2, lastAttempt: createdAt, syncError: 'x', createdAt,
  });

  it('fila → pendente, _falhas → falhou, _backup recente só com o que falta; limpar apaga tudo', async () => {
    await set(chave, [registro('a', 1, '2026-11-01T00:00:00Z')]);
    await set(`${chave}_falhas`, [
      { item: registro('b', 2, '2026-11-02T00:00:00Z'), motivo: 'Sem permissão.', erroOriginal: 'rls', codigo: '42501', falhouEm: '2026-11-03T00:00:00Z' },
    ]);
    await set(`${chave}_backup`, {
      snapshot: [registro('a', 1, '2026-11-01T00:00:00Z'), registro('c', 3, '2026-11-03T00:00:00Z')],
      timestamp: Date.now() - 60_000,
    });
    await set(`${chave}_schedule`, Date.now() + 1000);

    const itens = await migrador.ler();

    expect(itens.map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(itens.every((i) => i.tipo === tipo)).toBe(true);
    expect(itens[0].payload).toEqual({
      acao: 'salvar',
      dados: { farm_id: 'farm-1', retiro_id: 'ret-1', year: 2026, month: 1, num_animals: 40 },
    });
    expect(itens[0].falhou).toBeUndefined();
    expect(itens[1].falhou).toEqual({ mensagem: 'Sem permissão.', codigo: '42501' });
    expect(itens[2].falhou).toBeUndefined();
    expect(itens[0].farmId).toBe('farm-1');

    await migrador.limpar();
    for (const k of [chave, `${chave}_falhas`, `${chave}_backup`, `${chave}_schedule`]) {
      expect(await get(k)).toBeUndefined();
    }
  });

  it('_backup velho (> 1 h) é ignorado, como no SyncEngine', async () => {
    await set(`${chave}_backup`, { snapshot: [registro('velho', 5, '2026-10-01T00:00:00Z')], timestamp: Date.now() - 2 * 3_600_000 });
    expect(await migrador.ler()).toEqual([]);
  });

  it('o payload migrado passa na validação do executor', async () => {
    await set(chave, [registro('a', 1, '2026-11-01T00:00:00Z')]);
    const [item] = await migrador.ler();
    const executor = executoresSuplementosConfinamentoReposicao.find((e) => e.tipo === tipo)!;
    expect(executor.validarCorrecao!(item.payload)).toBeNull();
  });
});

describe('hermes_offline_queue (localStorage)', () => {
  const fila = [
    { id: 'op-lote', entity: 'lot', action: 'upsert', payload: { id: 'lot-1', name: 'L1' }, createdAt: '2026-11-01T00:00:00Z', retryCount: 0 },
    { id: 'op-sup', entity: 'supplement', action: 'upsert', payload: { id: 'supp-9', name: 'Sal', consumption_g_day: 80, farm_id: 'farm-1' }, createdAt: '2026-11-02T00:00:00Z', retryCount: 1 },
    { id: 'op-sup-del', entity: 'supplement', action: 'delete', payload: { id: 'supp-3' }, createdAt: '2026-11-03T00:00:00Z', retryCount: 0 },
    { id: 'op-conf', entity: 'confinement', action: 'upsert', payload: { farm_id: 'farm-1', retiro_id: 'ret-1', year: 2026, month: 8, num_animals: 12, gmd: 1.2 }, createdAt: '2026-11-04T00:00:00Z', retryCount: 0 },
    { id: 'op-nasc', entity: 'birth', action: 'upsert', payload: { id: 'n-1' }, createdAt: '2026-11-05T00:00:00Z', retryCount: 0 },
    { id: 'op-rep', entity: 'replacement', action: 'upsert', payload: { id: 'r-1', farm_id: 'farm-1', retiro_id: 'ret-2', year: 2026, month: 9, num_animals: 5 }, createdAt: '2026-11-06T00:00:00Z', retryCount: 0 },
    { id: 'op-rep-del', entity: 'replacement', action: 'delete', payload: { id: 'r-old' }, createdAt: '2026-11-07T00:00:00Z', retryCount: 0 },
  ];

  beforeEach(() => {
    localStorage.setItem(CHAVE_FILA_GENERICA, JSON.stringify(fila));
  });

  it('converte só suplemento, confinamento e reposição', async () => {
    const itens = await migradorFilaGenerica.ler();

    expect(itens.map((i) => i.tipo)).toEqual(['suplemento', 'suplemento', 'confinamento', 'reposicao', 'reposicao']);

    const [supCriar, supExcluir, conf, rep, repDel] = itens;
    // id do suplemento era a chave do insert: preservado.
    expect(supCriar.id).toBe('supp-9');
    expect(supCriar.payload).toEqual({ acao: 'criar', id: 'supp-9', farm_id: 'farm-1', name: 'Sal', consumption_g_day: 80 });
    // Exclusão: id determinístico a partir da operação (nunca o id do suplemento).
    expect(supExcluir.id).toBe(idDeterministico(`${CHAVE_FILA_GENERICA}:op-sup-del`));
    expect(supExcluir.id).not.toBe('supp-3');
    expect(supExcluir.payload).toEqual({ acao: 'excluir', id: 'supp-3' });
    expect(conf.payload).toEqual({
      acao: 'salvar',
      dados: { farm_id: 'farm-1', retiro_id: 'ret-1', year: 2026, month: 8, num_animals: 12, gmd: 1.2 },
    });
    expect(conf.criadoEm).toBe(Date.parse('2026-11-04T00:00:00Z'));
    // id do payload de reposição não vai para o upsert (a chave é o período).
    expect(rep.payload).toEqual({
      acao: 'salvar',
      dados: { farm_id: 'farm-1', retiro_id: 'ret-2', year: 2026, month: 9, num_animals: 5 },
    });
    expect(repDel.payload).toEqual({ acao: 'excluir', id: 'r-old' });
  });

  it('limpar() preserva lote, nascimento e outras entidades', async () => {
    await migradorFilaGenerica.ler();
    await migradorFilaGenerica.limpar();
    const resto = JSON.parse(localStorage.getItem(CHAVE_FILA_GENERICA)!);
    expect(resto.map((o: { id: string }) => o.id)).toEqual(['op-lote', 'op-nasc']);
  });

  it('limpar() relê a chave: o que o outro migrador já tirou continua fora', async () => {
    // Outro migrador (lote/nascimento) limpou primeiro.
    localStorage.setItem(
      CHAVE_FILA_GENERICA,
      JSON.stringify(fila.filter((o) => o.entity !== 'lot' && o.entity !== 'birth')),
    );
    await migradorFilaGenerica.ler();
    await migradorFilaGenerica.limpar();
    expect(localStorage.getItem(CHAVE_FILA_GENERICA)).toBeNull();
  });

  it('idempotente: ler duas vezes dá os mesmos ids; depois de limpar não há o que migrar', async () => {
    const a = await migradorFilaGenerica.ler();
    const b = await migradorFilaGenerica.ler();
    expect(b.map((i) => i.id)).toEqual(a.map((i) => i.id));
    await migradorFilaGenerica.limpar();
    expect(await migradorFilaGenerica.ler()).toEqual([]);
    await migradorFilaGenerica.limpar(); // de novo: não mexe no resto
    expect(JSON.parse(localStorage.getItem(CHAVE_FILA_GENERICA)!)).toHaveLength(2);
  });

  it('sem a chave ou com JSON inválido: nada a migrar e limpar() não apaga nada', async () => {
    localStorage.setItem(CHAVE_FILA_GENERICA, '{quebrado');
    expect(await migradorFilaGenerica.ler()).toEqual([]);
    await migradorFilaGenerica.limpar();
    expect(localStorage.getItem(CHAVE_FILA_GENERICA)).toBe('{quebrado');
  });
});

describe('idDeterministico', () => {
  it('mesma entrada → mesmo uuid v4 válido; entradas diferentes → ids diferentes', () => {
    const a = idDeterministico('x:1');
    expect(a).toBe(idDeterministico('x:1'));
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    const ids = new Set(Array.from({ length: 2000 }, (_, i) => idDeterministico(`op-${i}`)));
    expect(ids.size).toBe(2000);
  });
});

it('exporta os 5 migradores e cada um é idempotente (ler de novo dá o mesmo)', async () => {
  await set('pending_batches_queue', [{ id: 'k1', data: batida, retryCount: 0, createdAt: '2026-11-10T00:00:00Z' }]);
  expect(migradoresSuplementosConfinamentoReposicao).toHaveLength(5);
  for (const m of migradoresSuplementosConfinamentoReposicao) {
    expect(await m.ler()).toEqual(await m.ler());
  }
});
