/**
 * Issue #39: a migração das filas antigas não pode descartar o que não
 * converte nem apagar o que foi gravado depois do `ler()`.
 * Padrão do rebanho: `ler()` registra o que converteu; `limpar()` remove SÓ isso.
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.unmock('idb-keyval');

import { clear, get, set } from 'idb-keyval';
import type { ItemMigrado } from '@/lib/outbox/tipos';
import {
  CHAVE_FILA_ABASTECIMENTO,
  migradorAbastecimento,
  migradoresCampoETransferencia,
} from '@/lib/outbox/migracao/campoETransferencia';
import {
  CHAVE_FILA_GENERICA,
  migradorBatidasEmConflito,
  migradorBatidasPendentes,
  migradorConfinamentos,
  migradorFilaGenerica,
} from '@/lib/outbox/migracao/suplementosConfinamentoReposicao';
import { naoConvertidasPorMigrador } from '@/lib/outbox/migracao/leituraSegura';

const valido = (id: string) => ({
  id, lot_id: `lote-${id}`, amount_delivered_kg: 10, delivery_date: '2026-11-17T08:00:00.000Z',
  delivered_by: 'peao-1', farm_id: 'farm-1', createdAt: '2026-11-17T08:00:00.000Z',
});
const semLote = (id: string) => ({ ...valido(id), lot_id: undefined });

/** Outbox mínima: grava por id sem duplicar (como o núcleo faz). */
function outbox() {
  const itens = new Map<string, ItemMigrado>();
  return {
    itens,
    async migrar(migradores = migradoresCampoETransferencia) {
      for (const m of migradores) for (const i of await m.ler()) if (!itens.has(i.id)) itens.set(i.id, i);
      for (const m of migradores) await m.limpar();
    },
  };
}

beforeEach(async () => {
  await clear();
  localStorage.clear();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('abastecimento (pending_distributions_queue)', () => {
  it('item válido migra; o sem lot_id continua na chave antiga e ler() de novo o devolve sem duplicar o válido', async () => {
    await set(CHAVE_FILA_ABASTECIMENTO, [valido('ok'), semLote('ruim')]);
    await set(`${CHAVE_FILA_ABASTECIMENTO}_schedule`, 123);
    const o = outbox();

    await o.migrar();

    expect([...o.itens.keys()]).toEqual(['ok']);
    const restante = (await get(CHAVE_FILA_ABASTECIMENTO)) as Array<{ id: string }>;
    expect(restante.map((i) => i.id)).toEqual(['ruim']);
    expect(await get(`${CHAVE_FILA_ABASTECIMENTO}_schedule`)).toBe(123); // ainda há o que reler

    const segunda = await migradorAbastecimento.ler();
    expect(segunda).toEqual([]); // o inválido continua inválido; o válido já saiu
    expect(await get(CHAVE_FILA_ABASTECIMENTO)).toBeDefined();
    expect(naoConvertidasPorMigrador()[migradorAbastecimento.nome]).toBe(1);
    expect(console.warn).toHaveBeenCalled();
  });

  it('falha ilegível (item não objeto) e backup não convertido permanecem', async () => {
    await set(`${CHAVE_FILA_ABASTECIMENTO}_falhas`, [
      { item: valido('f1'), motivo: 'x' },
      { item: 'lixo', motivo: 'y' },
    ]);
    await set(`${CHAVE_FILA_ABASTECIMENTO}_backup`, { snapshot: [semLote('b1')], timestamp: Date.now() });
    await migradorAbastecimento.ler();
    await migradorAbastecimento.limpar();

    const falhas = (await get(`${CHAVE_FILA_ABASTECIMENTO}_falhas`)) as Array<{ item: unknown }>;
    expect(falhas.map((f) => f.item)).toEqual(['lixo']);
    const backup = (await get(`${CHAVE_FILA_ABASTECIMENTO}_backup`)) as { snapshot: Array<{ id: string }> };
    expect(backup.snapshot.map((i) => i.id)).toEqual(['b1']);
  });

  it('tudo converteu: apaga fila, falhas, backup e schedule', async () => {
    await set(CHAVE_FILA_ABASTECIMENTO, [valido('a')]);
    await set(`${CHAVE_FILA_ABASTECIMENTO}_backup`, { snapshot: [valido('a')], timestamp: Date.now() });
    await set(`${CHAVE_FILA_ABASTECIMENTO}_schedule`, 1);
    await outbox().migrar();
    for (const s of ['', '_falhas', '_backup', '_schedule']) {
      expect(await get(`${CHAVE_FILA_ABASTECIMENTO}${s}`)).toBeUndefined();
    }
  });

  it('item gravado entre ler() e limpar() sobrevive', async () => {
    await set(CHAVE_FILA_ABASTECIMENTO, [valido('a')]);
    await migradorAbastecimento.ler();
    await set(CHAVE_FILA_ABASTECIMENTO, [valido('a'), valido('novo')]);
    await migradorAbastecimento.limpar();
    const resto = (await get(CHAVE_FILA_ABASTECIMENTO)) as Array<{ id: string }>;
    expect(resto.map((i) => i.id)).toEqual(['novo']);
  });
});

describe('fila genérica: suplemento/confinamento/reposição', () => {
  const delSemId = { id: 'op-1', entity: 'supplement', action: 'delete', payload: {}, createdAt: '2026-11-01T00:00:00Z' };
  const upsert = { id: 'op-2', entity: 'supplement', action: 'upsert', payload: { id: 's-1', farm_id: 'f', name: 'Sal', consumption_g_day: 5 } };

  it('supplement delete sem payload.id NÃO é apagado em limpar(); o convertido é', async () => {
    localStorage.setItem(CHAVE_FILA_GENERICA, JSON.stringify([delSemId, upsert]));
    const itens = await migradorFilaGenerica.ler();
    expect(itens.map((i) => i.id)).toEqual(['s-1']);
    await migradorFilaGenerica.limpar();
    expect(JSON.parse(localStorage.getItem(CHAVE_FILA_GENERICA)!)).toEqual([delSemId]);
    expect(naoConvertidasPorMigrador()[migradorFilaGenerica.nome]).toBe(1);
    expect(console.warn).toHaveBeenCalled();
  });

  it('action desconhecida também permanece', async () => {
    const estranha = { id: 'op-9', entity: 'confinement', action: 'archive', payload: { id: 'c' } };
    localStorage.setItem(CHAVE_FILA_GENERICA, JSON.stringify([estranha]));
    expect(await migradorFilaGenerica.ler()).toEqual([]);
    await migradorFilaGenerica.limpar();
    expect(JSON.parse(localStorage.getItem(CHAVE_FILA_GENERICA)!)).toEqual([estranha]);
  });

  it('entrada de supplement gravada ENTRE ler() e limpar() sobrevive', async () => {
    localStorage.setItem(CHAVE_FILA_GENERICA, JSON.stringify([upsert]));
    await migradorFilaGenerica.ler();
    const tardia = { id: 'op-3', entity: 'supplement', action: 'upsert', payload: { id: 's-2', farm_id: 'f', name: 'Mineral', consumption_g_day: 9 } };
    localStorage.setItem(CHAVE_FILA_GENERICA, JSON.stringify([upsert, tardia]));
    await migradorFilaGenerica.limpar();
    expect(JSON.parse(localStorage.getItem(CHAVE_FILA_GENERICA)!)).toEqual([tardia]);
  });
});

describe('confinamento (SyncEngine)', () => {
  it('entrada sem id fica na fila e a chave não é apagada', async () => {
    await set('pending_confinements_queue', [
      { id: 'c1', farm_id: 'f', retiro_id: 'r', year: 2026, month: 1, num_animals: 3, createdAt: '2026-11-01T00:00:00Z' },
      { farm_id: 'f', month: 2 },
    ]);
    await set('pending_confinements_queue_schedule', 1);
    const itens = await migradorConfinamentos.ler();
    expect(itens.map((i) => i.id)).toEqual(['c1']);
    await migradorConfinamentos.limpar();
    expect(await get('pending_confinements_queue')).toEqual([{ farm_id: 'f', month: 2 }]);
    expect(await get('pending_confinements_queue_schedule')).toBe(1);
  });
});

describe('batidas', () => {
  it('pending_batches_queue: item sem data NÃO é apagado; o válido é', async () => {
    const batida = { farm_id: 'f', supplement_id: 's', batch_name: 'b', batch_date: '2026-11-10', total_cost: 1, bags_produced: 1, bag_weight_kg: 1, notes: null, created_by: 'u', ingredients: [] };
    await set('pending_batches_queue', [
      { id: 'b-ok', data: batida, createdAt: '2026-11-10T10:00:00.000Z' },
      { id: 'b-sem-data', createdAt: '2026-11-10T11:00:00.000Z' },
    ]);
    const itens = await migradorBatidasPendentes.ler();
    expect(itens.map((i) => i.id)).toEqual(['b-ok']);
    await migradorBatidasPendentes.limpar();
    expect(await get('pending_batches_queue')).toEqual([{ id: 'b-sem-data', createdAt: '2026-11-10T11:00:00.000Z' }]);
    expect(naoConvertidasPorMigrador()[migradorBatidasPendentes.nome]).toBe(1);
  });

  it('batch_conflicts_queue: item sem data permanece; gravado entre ler e limpar sobrevive', async () => {
    const data = { farm_id: 'f' };
    await set('batch_conflicts_queue', [{ id: 'c1', data, motivo: 'm' }, { id: 'c2' }]);
    await migradorBatidasEmConflito.ler();
    await set('batch_conflicts_queue', [{ id: 'c1', data, motivo: 'm' }, { id: 'c2' }, { id: 'c3', data }]);
    await migradorBatidasEmConflito.limpar();
    expect(((await get('batch_conflicts_queue')) as Array<{ id: string }>).map((i) => i.id)).toEqual(['c2', 'c3']);
  });
});
