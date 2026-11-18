/**
 * Migração das filas antigas do rebanho para a outbox: IndexedDB real
 * (fake-indexeddb) da mortalitySync e o localStorage `hermes_offline_queue`.
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';

// O setup global simula o idb-keyval com um Map; aqui queremos o de verdade
vi.unmock('idb-keyval');

import { clear, get, set } from 'idb-keyval';
import {
  CHAVE_FILA_GENERICA,
  CHAVE_IDB_MORTES,
  idDeterministico,
  migradorFilaGenericaRebanho,
  migradorMortesIdb,
  migradoresRebanho,
} from '@/lib/outbox/migracao/rebanho';
import type { ItemMigrado } from '@/lib/outbox/tipos';

const AGORA = Date.parse('2026-11-17T12:00:00Z');

function morteAntiga(id: string, chave: string, criadoEm = '2026-11-15T10:00:00Z') {
  return {
    id,
    farm_id: 'fazenda-1',
    input: { lot_id: 'lote-1', quantity: 2, death_date: '2026-11-15', cause: 'doenca', idempotency_key: chave },
    registered_by: 'u1',
    registered_by_name: 'Peão',
    idempotency_key: chave,
    retryCount: 3,
    createdAt: criadoEm,
  };
}

function filaGenerica() {
  return JSON.parse(localStorage.getItem(CHAVE_FILA_GENERICA) || '[]') as Array<{ id: string; entity: string }>;
}

beforeEach(async () => {
  await clear();
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(AGORA);
});

// ─── (a) IDB da mortalitySync ──────────────────────────────────────────────

describe('migrador IDB pending_deaths_queue', () => {
  it('usa a chave real do MortalitySyncEngine', () => {
    expect(CHAVE_IDB_MORTES).toBe('pending_deaths_queue');
    expect(migradoresRebanho).toContain(migradorMortesIdb);
    expect(migradoresRebanho).toContain(migradorFilaGenericaRebanho);
  });

  it('fila normal: preserva a chave de idempotência como id e mantém a ordem', async () => {
    await set(CHAVE_IDB_MORTES, [
      morteAntiga('local-b', 'chave-b', '2026-11-15T11:00:00Z'),
      morteAntiga('local-a', 'chave-a', '2026-11-15T10:00:00Z'),
    ]);
    const itens = await migradorMortesIdb.ler();
    expect(itens.map((i) => i.id)).toEqual(['chave-a', 'chave-b']);
    const [primeiro] = itens as ItemMigrado<{ input: { idempotency_key: string; lot_id: string }; farm_id: string }>[];
    expect(primeiro).toMatchObject({
      tipo: 'morte',
      criadoEm: Date.parse('2026-11-15T10:00:00Z'),
      usuarioId: 'u1',
      farmId: 'fazenda-1',
    });
    expect(primeiro.payload.input).toMatchObject({ lot_id: 'lote-1', idempotency_key: 'chave-a' });
    expect(primeiro.falhou).toBeUndefined();
  });

  it('item antigo sem idempotency_key usa a do input e, por último, o id local', async () => {
    const semChave = { ...morteAntiga('local-x', 'chave-input'), idempotency_key: undefined };
    const semNada = { ...morteAntiga('local-y', ''), idempotency_key: undefined, input: { ...morteAntiga('l', '').input, idempotency_key: undefined } };
    await set(CHAVE_IDB_MORTES, [semChave, semNada]);
    const ids = (await migradorMortesIdb.ler()).map((i) => i.id);
    expect(ids).toEqual(['chave-input', 'local-y']);
  });

  it('fila de falhas entra como falhou, com o motivo sem o prefixo [RECUSADO]', async () => {
    await set(`${CHAVE_IDB_MORTES}_falhas`, [
      {
        item: morteAntiga('local-f', 'chave-f'),
        motivo: '[RECUSADO] Lote nao encontrado nesta fazenda',
        erroOriginal: '[RECUSADO] Lote nao encontrado nesta fazenda',
        codigo: 'LOT_NOT_FOUND',
        falhouEm: '2026-11-16T00:00:00Z',
      },
    ]);
    const [item] = await migradorMortesIdb.ler();
    expect(item.id).toBe('chave-f');
    expect(item.falhou).toEqual({ mensagem: 'Lote nao encontrado nesta fazenda', codigo: 'LOT_NOT_FOUND' });
  });

  it('backup recente: só o que não está na fila nem nas falhas; backup velho é ignorado', async () => {
    await set(CHAVE_IDB_MORTES, [morteAntiga('local-1', 'chave-1')]);
    await set(`${CHAVE_IDB_MORTES}_falhas`, [{ item: morteAntiga('local-2', 'chave-2'), motivo: 'x' }]);
    await set(`${CHAVE_IDB_MORTES}_backup`, {
      snapshot: [morteAntiga('local-1', 'chave-1'), morteAntiga('local-2', 'chave-2'), morteAntiga('local-3', 'chave-3')],
      timestamp: AGORA - 10 * 60_000,
    });
    expect((await migradorMortesIdb.ler()).map((i) => i.id).sort()).toEqual(['chave-1', 'chave-2', 'chave-3']);

    await set(`${CHAVE_IDB_MORTES}_backup`, {
      snapshot: [morteAntiga('local-4', 'chave-4')],
      timestamp: AGORA - 2 * 3_600_000,
    });
    expect((await migradorMortesIdb.ler()).map((i) => i.id)).not.toContain('chave-4');
  });

  it('limpar preserva a entrada sem `input` (não convertida) e avisa', async () => {
    const semInput = { id: 'quebrada', farm_id: 'fazenda-1', registered_by: 'u1' };
    await set(CHAVE_IDB_MORTES, [morteAntiga('local-1', 'chave-1'), semInput]);
    await set(`${CHAVE_IDB_MORTES}_falhas`, [{ item: morteAntiga('local-2', 'chave-2'), motivo: 'x' }, { item: semInput }]);
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect((await migradorMortesIdb.ler()).map((i) => i.id).sort()).toEqual(['chave-1', 'chave-2']);
    await migradorMortesIdb.limpar();

    expect(await get(CHAVE_IDB_MORTES)).toEqual([semInput]);
    expect(await get(`${CHAVE_IDB_MORTES}_falhas`)).toEqual([{ item: semInput }]);
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('não puderam ser lidos'));
    aviso.mockRestore();
  });

  it('limpar preserva a morte gravada entre ler() e limpar() (aba antiga ainda aberta)', async () => {
    await set(CHAVE_IDB_MORTES, [morteAntiga('local-1', 'chave-1')]);
    expect(await migradorMortesIdb.ler()).toHaveLength(1);

    const nova = morteAntiga('local-9', 'chave-9');
    await set(CHAVE_IDB_MORTES, [morteAntiga('local-1', 'chave-1'), nova]);
    await migradorMortesIdb.limpar();

    expect(await get(CHAVE_IDB_MORTES)).toEqual([nova]);
    expect((await migradorMortesIdb.ler()).map((i) => i.id)).toEqual(['chave-9']);
  });

  it('limpar apaga fila, falhas, backup e agenda; rodar de novo não devolve nada', async () => {
    await set(CHAVE_IDB_MORTES, [morteAntiga('local-1', 'chave-1')]);
    await set(`${CHAVE_IDB_MORTES}_falhas`, [{ item: morteAntiga('local-2', 'chave-2'), motivo: 'x' }]);
    await set(`${CHAVE_IDB_MORTES}_backup`, { snapshot: [], timestamp: AGORA });
    await set(`${CHAVE_IDB_MORTES}_schedule`, AGORA + 1000);
    await set('outra_fila', ['intacta']);

    expect(await migradorMortesIdb.ler()).toHaveLength(2);
    await migradorMortesIdb.limpar();

    for (const sufixo of ['', '_falhas', '_backup', '_schedule']) {
      expect(await get(`${CHAVE_IDB_MORTES}${sufixo}`)).toBeUndefined();
    }
    expect(await get('outra_fila')).toEqual(['intacta']);
    expect(await migradorMortesIdb.ler()).toEqual([]);
  });

  it('ler duas vezes devolve os mesmos ids (não duplica se o núcleo rodar de novo)', async () => {
    await set(CHAVE_IDB_MORTES, [morteAntiga('local-1', 'chave-1')]);
    const a = await migradorMortesIdb.ler();
    const b = await migradorMortesIdb.ler();
    expect(a.map((i) => i.id)).toEqual(b.map((i) => i.id));
  });

  it('IDB vazio: nada a migrar', async () => {
    expect(await migradorMortesIdb.ler()).toEqual([]);
  });
});

// ─── (b) hermes_offline_queue ──────────────────────────────────────────────

const OPS = [
  {
    id: 'op-lote-novo',
    entity: 'lot',
    action: 'upsert',
    payload: { id: 'lote-novo', farm_id: 'fazenda-1', name: 'Recria', pasture_id: 'pasto-1', animal_count: 30 },
    createdAt: '2026-11-15T08:00:00Z',
    retryCount: 0,
  },
  {
    id: 'op-sup',
    entity: 'supplement',
    action: 'upsert',
    payload: { id: 'sup-1', farm_id: 'fazenda-1', name: 'Sal' },
    createdAt: '2026-11-15T08:30:00Z',
    retryCount: 0,
  },
  {
    id: 'op-lote-edit',
    entity: 'lot',
    action: 'upsert',
    payload: { _modo: 'update', id: 'lote-1', farm_id: 'fazenda-1', name: 'Engorda', animal_count: 99 },
    createdAt: '2026-11-15T09:00:00Z',
    retryCount: 2,
  },
  {
    id: 'op-lote-del',
    entity: 'lot',
    action: 'delete',
    payload: { id: 'lote-2', farm_id: 'fazenda-1', motivo: 'Vendido', zerar_animais: true },
    createdAt: '2026-11-15T10:00:00Z',
    retryCount: 0,
  },
  {
    id: 'op-birth',
    entity: 'birth',
    action: 'upsert',
    payload: {
      id: 'nasc-local',
      farm_id: 'fazenda-1',
      input: {
        pasture_id: 'pasto-1',
        birth_date: '2026-11-15',
        details: [{ breed_id: 'raca-1', sex: 'macho', quantity: 2 }],
        idempotency_key: 'chave-nasc',
      },
      idempotency_key: 'chave-nasc',
      registered_by: 'u1',
      registered_by_name: 'Peão',
      createdAt: '2026-11-15T11:00:00Z',
    },
    createdAt: '2026-11-15T11:00:00Z',
    retryCount: 0,
  },
  {
    id: 'op-confinamento',
    entity: 'confinement',
    action: 'upsert',
    payload: { id: 'conf-1', farm_id: 'fazenda-1' },
    createdAt: '2026-11-15T11:30:00Z',
    retryCount: 0,
  },
  {
    id: 'op-birth-del',
    entity: 'birth',
    action: 'delete',
    payload: { id: 'birth-servidor', farm_id: 'fazenda-1' },
    createdAt: '2026-11-15T12:00:00Z',
    retryCount: 0,
  },
  {
    id: 'op-reposicao',
    entity: 'replacement',
    action: 'delete',
    payload: { id: 'rep-1' },
    createdAt: '2026-11-15T12:30:00Z',
    retryCount: 0,
  },
];

describe('migrador hermes_offline_queue (lot e birth)', () => {
  beforeEach(() => {
    localStorage.setItem(CHAVE_FILA_GENERICA, JSON.stringify(OPS));
  });

  it('converte só lot e birth, na ordem do lançamento', async () => {
    const itens = await migradorFilaGenericaRebanho.ler();
    expect(itens.map((i) => i.tipo)).toEqual([
      'lote_criar',
      'lote_editar',
      'lote_excluir',
      'nascimento',
      'nascimento_reverter',
    ]);
  });

  it('lote criado: o id do lote é o id do item (chave do insert) e a quantidade inicial vai junto', async () => {
    const [criar] = await migradorFilaGenericaRebanho.ler();
    expect(criar.id).toBe('lote-novo');
    expect(criar.payload).toEqual({
      lote: { id: 'lote-novo', farm_id: 'fazenda-1', name: 'Recria', pasture_id: 'pasto-1', animal_count: 30 },
    });
    expect(criar.farmId).toBe('fazenda-1');
    expect(criar.criadoEm).toBe(Date.parse('2026-11-15T08:00:00Z'));
  });

  it('edição offline vira lote_editar SEM animal_count, com id determinístico', async () => {
    const itens = await migradorFilaGenericaRebanho.ler();
    const editar = itens.find((i) => i.tipo === 'lote_editar')!;
    expect(editar.id).toBe(idDeterministico('hermes:op-lote-edit'));
    expect(editar.payload).toEqual({ lote_id: 'lote-1', farm_id: 'fazenda-1', campos: { name: 'Engorda' }, nome: 'Engorda' });
  });

  it('exclusão guarda motivo e confirmação de zerar; operação antiga sem o campo vai sem confirmação', async () => {
    const itens = await migradorFilaGenericaRebanho.ler();
    expect(itens.find((i) => i.tipo === 'lote_excluir')!.payload).toEqual({
      lote_id: 'lote-2',
      farm_id: 'fazenda-1',
      motivo: 'Vendido',
      zerar_animais: true,
    });

    localStorage.setItem(
      CHAVE_FILA_GENERICA,
      JSON.stringify([{ id: 'op-velha', entity: 'lot', action: 'delete', payload: { id: 'lote-3' }, createdAt: '2026-11-01T00:00:00Z' }]),
    );
    const [velha] = await migradorFilaGenericaRebanho.ler();
    expect(velha.payload).toMatchObject({ lote_id: 'lote-3', motivo: null, zerar_animais: false });
  });

  it('nascimento preserva a chave de idempotência como id; reversão ganha id determinístico', async () => {
    const itens = await migradorFilaGenericaRebanho.ler();
    const nasc = itens.find((i) => i.tipo === 'nascimento')!;
    expect(nasc.id).toBe('chave-nasc');
    expect(nasc.usuarioId).toBe('u1');
    expect(nasc.payload).toMatchObject({
      farm_id: 'fazenda-1',
      input: { pasture_id: 'pasto-1', idempotency_key: 'chave-nasc' },
      registered_by: 'u1',
    });
    const rev = itens.find((i) => i.tipo === 'nascimento_reverter')!;
    expect(rev.id).toBe(idDeterministico('hermes:op-birth-del'));
    expect(rev.payload).toEqual({ birth_id: 'birth-servidor', farm_id: 'fazenda-1' });
  });

  it('nascimento antigo sem idempotency_key usa o id local (era a chave usada no envio)', async () => {
    const semChave = {
      id: 'op-n',
      entity: 'birth',
      action: 'upsert',
      payload: { id: 'nasc-local-2', farm_id: 'fazenda-1', input: { pasture_id: 'p', birth_date: '2026-11-01', details: [] } },
      createdAt: '2026-11-01T00:00:00Z',
    };
    localStorage.setItem(CHAVE_FILA_GENERICA, JSON.stringify([semChave]));
    const [item] = await migradorFilaGenericaRebanho.ler();
    expect(item.id).toBe('nasc-local-2');
  });

  it('limpar tira só as entradas dele e preserva suplemento, confinamento e reposição', async () => {
    await migradorFilaGenericaRebanho.ler();
    await migradorFilaGenericaRebanho.limpar();
    expect(filaGenerica().map((op) => op.id)).toEqual(['op-sup', 'op-confinamento', 'op-reposicao']);
  });

  it('limpar relê a chave: entrada de outra entidade gravada entre ler() e limpar() fica', async () => {
    await migradorFilaGenericaRebanho.ler();
    const atual = filaGenerica();
    localStorage.setItem(
      CHAVE_FILA_GENERICA,
      JSON.stringify([...atual, { id: 'op-nova', entity: 'supplement', action: 'delete', payload: { id: 's2' } }]),
    );
    await migradorFilaGenericaRebanho.limpar();
    expect(filaGenerica().map((op) => op.id)).toEqual(['op-sup', 'op-confinamento', 'op-reposicao', 'op-nova']);
  });

  it('só com entradas do rebanho: limpar remove a chave', async () => {
    localStorage.setItem(CHAVE_FILA_GENERICA, JSON.stringify(OPS.filter((op) => op.entity === 'lot')));
    await migradorFilaGenericaRebanho.ler();
    await migradorFilaGenericaRebanho.limpar();
    expect(localStorage.getItem(CHAVE_FILA_GENERICA)).toBeNull();
  });

  it('idempotente: rodar duas vezes devolve os mesmos ids; depois de limpar, nada', async () => {
    const a = (await migradorFilaGenericaRebanho.ler()).map((i) => i.id);
    const b = (await migradorFilaGenericaRebanho.ler()).map((i) => i.id);
    expect(a).toEqual(b);
    await migradorFilaGenericaRebanho.limpar();
    expect(await migradorFilaGenericaRebanho.ler()).toEqual([]);
    await migradorFilaGenericaRebanho.limpar();
    expect(filaGenerica().map((op) => op.id)).toEqual(['op-sup', 'op-confinamento', 'op-reposicao']);
  });

  it('fila vazia, ausente ou corrompida: nada a migrar e nada apagado', async () => {
    localStorage.removeItem(CHAVE_FILA_GENERICA);
    expect(await migradorFilaGenericaRebanho.ler()).toEqual([]);
    localStorage.setItem(CHAVE_FILA_GENERICA, '{quebrado');
    expect(await migradorFilaGenericaRebanho.ler()).toEqual([]);
    await migradorFilaGenericaRebanho.limpar();
    expect(localStorage.getItem(CHAVE_FILA_GENERICA)).toBe('{quebrado');
  });
});

describe('idDeterministico', () => {
  it('mesma origem → mesmo id em formato uuid; origens diferentes → ids diferentes', () => {
    const a = idDeterministico('hermes:op-1');
    expect(a).toBe(idDeterministico('hermes:op-1'));
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(idDeterministico('hermes:op-2')).not.toBe(a);
  });
});
