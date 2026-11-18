/**
 * Migração das filas antigas do Modo Campo (`pending_distributions_queue`) e da
 * transferência (`transfer_sync_queue`) para a outbox, com IndexedDB de verdade
 * (fake-indexeddb) e o idb-keyval real.
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.unmock('idb-keyval');

import { clear, get, set, keys } from 'idb-keyval';
import type { ItemMigrado } from '@/lib/outbox/tipos';
import {
  CHAVE_FILA_ABASTECIMENTO,
  CHAVE_FILA_TRANSFERENCIA,
  migradorAbastecimento,
  migradorTransferencia,
  migradoresCampoETransferencia,
} from '@/lib/outbox/migracao/campoETransferencia';
import type { PayloadAbastecimento, PayloadTransferencia } from '@/lib/outbox/executores/campoETransferencia';

function distribuicaoAntiga(id: string, createdAt: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    lot_id: `lote-${id}`,
    amount_delivered_kg: 50,
    delivery_date: createdAt,
    cocho_quality: 'good',
    has_reservoir: false,
    cocho_bags_added: 2,
    delivered_by: 'peao-1',
    farm_id: 'farm-1',
    retryCount: 3,
    lastAttempt: '2026-11-17T11:00:00.000Z',
    syncError: 'Failed to fetch',
    adiadoPor: 'sem-rede',
    createdAt,
    ...extra,
  };
}

function transferenciaAntiga(filaId: string, trId: string, createdAt: string) {
  return {
    id: filaId,
    tipo: 'transferencia',
    payload: {
      id: trId,
      pasture_origem_id: 'pasto-a',
      pasture_origem_nome: 'Pasto A',
      farm_id: 'farm-1',
      tipo: 'total',
      quantidade_total: 5,
      destinos: [{ pasture_destino_id: 'pasto-b', pasture_destino_nome: 'Pasto B', quantidade: 5 }],
      usuario_id: 'peao-1',
      usuario_nome: 'Peão',
      lote_origem_id: 'lote-a',
      status: 'pendente',
      created_at: createdAt,
    },
    tentativas: 0,
    max_tentativas: 5,
    created_at: createdAt,
    updated_at: createdAt,
  };
}

/** Outbox mínima: grava por id (como `enfileirar` com `id`), sem duplicar. */
function outboxPorId() {
  const itens = new Map<string, ItemMigrado>();
  return {
    itens,
    async migrar() {
      for (const m of migradoresCampoETransferencia) {
        const lidos = await m.ler();
        for (const i of lidos) if (!itens.has(i.id)) itens.set(i.id, i);
        await m.limpar();
      }
    },
  };
}

beforeEach(async () => {
  await clear();
});

describe('ambiente', () => {
  it('usa o idb-keyval real sobre fake-indexeddb (não o mock global do setup)', () => {
    expect(vi.isMockFunction(get)).toBe(false);
    expect(typeof indexedDB.open).toBe('function');
  });
});

describe('migrador do abastecimento', () => {
  it('fila normal + falhas viram itens com o id antigo, criadoEm e payload limpo', async () => {
    await set(CHAVE_FILA_ABASTECIMENTO, [
      distribuicaoAntiga('d2', '2026-11-17T09:00:00.000Z'),
      distribuicaoAntiga('d1', '2026-11-17T08:00:00.000Z'),
    ]);
    await set(`${CHAVE_FILA_ABASTECIMENTO}_falhas`, [
      {
        item: distribuicaoAntiga('d3', '2026-11-16T08:00:00.000Z'),
        motivo: 'O registro aponta para um lote ou pasto que não existe mais.',
        erroOriginal: 'insert or update violates foreign key',
        codigo: '23503',
        falhouEm: '2026-11-16T09:00:00.000Z',
      },
    ]);

    const itens = await migradorAbastecimento.ler();

    expect(itens.map((i) => i.id)).toEqual(['d3', 'd1', 'd2']); // ordem do lançamento
    const d1 = itens.find((i) => i.id === 'd1')!;
    expect(d1).toMatchObject({
      tipo: 'abastecimento',
      criadoEm: Date.parse('2026-11-17T08:00:00.000Z'),
      usuarioId: 'peao-1',
      farmId: 'farm-1',
    });
    expect(d1.falhou).toBeUndefined();
    const payload = d1.payload as PayloadAbastecimento & Record<string, unknown>;
    expect(payload.lot_id).toBe('lote-d1');
    expect(payload.delivered_by).toBe('peao-1');
    for (const campo of ['id', 'retryCount', 'lastAttempt', 'syncError', 'adiadoPor', 'createdAt']) {
      expect(payload).not.toHaveProperty(campo);
    }

    const d3 = itens.find((i) => i.id === 'd3')!;
    expect(d3.falhou).toEqual({
      mensagem: 'O registro aponta para um lote ou pasto que não existe mais.',
      codigo: '23503',
    });
  });

  it('backup recente só acrescenta o que não está na fila nem nas falhas; backup velho é ignorado', async () => {
    await set(CHAVE_FILA_ABASTECIMENTO, [distribuicaoAntiga('d1', '2026-11-17T08:00:00.000Z')]);
    await set(`${CHAVE_FILA_ABASTECIMENTO}_backup`, {
      snapshot: [
        distribuicaoAntiga('d1', '2026-11-17T08:00:00.000Z', { cocho_bags_added: 99 }),
        distribuicaoAntiga('d9', '2026-11-17T07:00:00.000Z'),
      ],
      timestamp: Date.now() - 60_000,
    });
    const itens = await migradorAbastecimento.ler();
    expect(itens.map((i) => i.id)).toEqual(['d9', 'd1']);
    // Em conflito, vale a fila (não o backup).
    expect((itens[1].payload as PayloadAbastecimento).cocho_bags_added).toBe(2);

    await set(`${CHAVE_FILA_ABASTECIMENTO}_backup`, {
      snapshot: [distribuicaoAntiga('d9', '2026-11-17T07:00:00.000Z')],
      timestamp: Date.now() - 2 * 3_600_000,
    });
    expect((await migradorAbastecimento.ler()).map((i) => i.id)).toEqual(['d1']);
  });

  it('nada para migrar: devolve lista vazia', async () => {
    expect(await migradorAbastecimento.ler()).toEqual([]);
  });
});

describe('migrador da transferência', () => {
  it('usa o id da TRANSFERÊNCIA (p_transferencia_id), não o id do item da fila antiga', async () => {
    await set(CHAVE_FILA_TRANSFERENCIA, [transferenciaAntiga('fila-1', 'tr-1', '2026-11-17T08:00:00.000Z')]);
    const [item] = await migradorTransferencia.ler();
    expect(item.id).toBe('tr-1');
    expect(item.tipo).toBe('transferencia');
    expect((item.payload as PayloadTransferencia).id).toBe('tr-1');
    expect((item.payload as PayloadTransferencia).lote_origem_id).toBe('lote-a');
    expect(item.criadoEm).toBe(Date.parse('2026-11-17T08:00:00.000Z'));
    expect(item).toMatchObject({ usuarioId: 'peao-1', farmId: 'farm-1' });
  });

  it('falhas entram como falhou, sem o prefixo RECUSA: e sem o código no texto (formato legado)', async () => {
    await set(`${CHAVE_FILA_TRANSFERENCIA}_falhas`, [
      {
        item: transferenciaAntiga('fila-2', 'tr-2', '2026-11-17T08:00:00.000Z'),
        motivo: 'Só há 3 animais.',
        erroOriginal: 'Só há 3 animais.',
        codigo: 'RECUSA:QUANTIDADE_INSUFICIENTE',
        falhouEm: '2026-11-17T09:00:00.000Z',
      },
      {
        item: transferenciaAntiga('fila-3', 'tr-3', '2026-11-17T07:00:00.000Z'),
        motivo: 'LOTE_ORIGEM_INVALIDO: O lote saiu do pasto',
        erroOriginal: 'LOTE_ORIGEM_INVALIDO: O lote saiu do pasto',
        falhouEm: '2026-11-17T09:00:00.000Z',
      },
    ]);
    const itens = await migradorTransferencia.ler();
    expect(itens.map((i) => [i.id, i.falhou])).toEqual([
      ['tr-3', { mensagem: 'O lote saiu do pasto', codigo: 'LOTE_ORIGEM_INVALIDO' }],
      ['tr-2', { mensagem: 'Só há 3 animais.', codigo: 'QUANTIDADE_INSUFICIENTE' }],
    ]);
  });
});

describe('migração completa', () => {
  async function semearTudo() {
    await set(CHAVE_FILA_ABASTECIMENTO, [distribuicaoAntiga('d1', '2026-11-17T08:00:00.000Z')]);
    await set(`${CHAVE_FILA_ABASTECIMENTO}_falhas`, [
      { item: distribuicaoAntiga('d2', '2026-11-17T08:30:00.000Z'), motivo: 'Recusado', falhouEm: '' },
    ]);
    await set(`${CHAVE_FILA_ABASTECIMENTO}_backup`, { snapshot: [], timestamp: Date.now() });
    await set(`${CHAVE_FILA_ABASTECIMENTO}_schedule`, Date.now() + 60_000);
    await set(CHAVE_FILA_TRANSFERENCIA, [transferenciaAntiga('fila-1', 'tr-1', '2026-11-17T09:00:00.000Z')]);
    await set(`${CHAVE_FILA_TRANSFERENCIA}_falhas`, []);
    // Filas de outros fluxos: não são deste migrador.
    await set('pending_mortality_queue', [{ id: 'm1' }]);
    await set('pending_mortality_queue_falhas', [{ item: { id: 'm2' } }]);
  }

  it('limpar() apaga só as chaves dele', async () => {
    await semearTudo();
    for (const m of migradoresCampoETransferencia) await m.ler(); // limpar() só tira o que ler() converteu
    for (const m of migradoresCampoETransferencia) await m.limpar();
    expect((await keys()).sort()).toEqual(['pending_mortality_queue', 'pending_mortality_queue_falhas']);
    expect(await get('pending_mortality_queue')).toEqual([{ id: 'm1' }]);
  });

  it('rodar duas vezes não duplica (ids preservados; a 2ª leitura vem vazia)', async () => {
    await semearTudo();
    const outbox = outboxPorId();
    await outbox.migrar();
    expect([...outbox.itens.keys()].sort()).toEqual(['d1', 'd2', 'tr-1']);
    expect(outbox.itens.get('d2')!.falhou?.mensagem).toBe('Recusado');

    await outbox.migrar();
    expect(outbox.itens.size).toBe(3);
  });

  it('se a gravação na outbox falhar antes do limpar, a leitura repete os mesmos ids', async () => {
    await semearTudo();
    const primeira = await migradorAbastecimento.ler();
    const segunda = await migradorAbastecimento.ler();
    expect(segunda.map((i) => i.id)).toEqual(primeira.map((i) => i.id));
  });
});
