/**
 * Outbox no banco local `sal-campo`: fila nas tabelas de lá, efeitos otimistas
 * no escopo de quem lançou, reaplicação dentro da transação do pacote de
 * campo (sem contar duas vezes), contador por escopo e migração do banco
 * antigo `maxima_outbox`.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mockSupabase } from '../setup';
// Antes de qualquer import do Dexie: IndexedDB em memória (fake-indexeddb)
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A, CAPATAZ_A } from '../helpers/bancoLocalDeTeste';
import {
  bancoLocal,
  contarPendencias as contarPendenciasDoBancoLocal,
  escopoDe,
  gravarPacote,
  lerLinha,
  type BancoLocal,
  type PacoteDeCampo,
} from '@/lib/bancoLocal';
import { ArmazemDexiePreguicoso, criarBancoOutbox } from '@/lib/outbox/armazemDexie';
import { bancoLocalPorEscopo, tabelasOutboxDe } from '@/lib/outbox/bancoLocalSalCampo';
import { ligarBancoLocal } from '@/lib/outbox/ligar';
import { criarMigradorBancoOutboxAntigo } from '@/lib/outbox/migracao/bancoOutboxAntigo';
import { efeitosDaBatida, type PayloadBatida } from '@/lib/outbox/executores/suplementosConfinamentoReposicao';
import type { PayloadMorte } from '@/lib/outbox/executores/rebanho';
import type { ItemOutbox } from '@/lib/outbox/tipos';
import { montarOutboxDeTeste } from './outboxDeTeste';

const ESCOPO_ADMIN = escopoDe(FAZENDA_A, ADMIN_A);
const ESCOPO_CAPATAZ = escopoDe(FAZENDA_A, CAPATAZ_A);
const MILHO = `${FAZENDA_A}:milho`;
const UREIA = `${FAZENDA_A}:ureia`;
const LOTE = `${FAZENDA_A}:lote-1`;

function insumos(milho = 1000, ureia = 200) {
  return [
    { id: MILHO, farm_id: FAZENDA_A, name: 'Milho', unit: 'kg', unit_cost: 1, current_stock: milho, min_stock: 0 },
    { id: UREIA, farm_id: FAZENDA_A, name: 'Ureia', unit: 'kg', unit_cost: 3, current_stock: ureia, min_stock: 0 },
  ];
}

/** Pacote do escopo com o estoque do servidor; `semEstoque` = servidor na 0040. */
function pacote(userId: string, opcoes: { milho?: number; ureia?: number; loteAnimais?: number; semEstoque?: boolean } = {}) {
  const p = criarPacoteFalso({
    farmId: FAZENDA_A,
    userId,
    conjuntos: { supplement_ingredients: insumos(opcoes.milho, opcoes.ureia) },
  }) as PacoteDeCampo;
  if (opcoes.loteAnimais !== undefined) {
    p.lots = (p.lots as Array<Record<string, unknown>>).map((l) =>
      l.id === LOTE ? { ...l, animal_count: opcoes.loteAnimais } : l,
    );
  }
  if (opcoes.semEstoque) delete p.supplement_ingredients;
  return p;
}

function batida(ingredientes: Array<[string, number]>, criadoPor = ADMIN_A): PayloadBatida {
  return {
    farm_id: FAZENDA_A,
    supplement_id: `${FAZENDA_A}:sup-1`,
    batch_name: 'Batida 1',
    batch_date: '2026-11-17',
    total_cost: 100,
    bags_produced: 10,
    bag_weight_kg: 30,
    notes: null,
    created_by: criadoPor,
    ingredients: ingredientes.map(([ingredient_id, quantity_used]) => ({ ingredient_id, quantity_used, unit_cost_at_time: 1 })),
  };
}

function morte(quantidade: number): PayloadMorte {
  return {
    farm_id: FAZENDA_A,
    input: { lot_id: LOTE, quantity: quantidade, death_date: '2026-11-17', cause: 'doenca' } as PayloadMorte['input'],
    registered_by: ADMIN_A,
    registered_by_name: 'Admin',
  };
}

async function estoque(escopo: string, id: string): Promise<number | undefined> {
  return (await lerLinha('supplement_ingredients', escopo, id))?.current_stock;
}

async function animais(escopo: string): Promise<number | undefined> {
  return (await lerLinha('lots', escopo, LOTE))?.animal_count;
}

let db: BancoLocal;
let desligar: () => void = () => {};

function montar() {
  const montado = montarOutboxDeTeste({
    armazem: new ArmazemDexiePreguicoso(() => tabelasOutboxDe(bancoLocal())),
    bancoLocal: bancoLocalPorEscopo,
  });
  desligar = ligarBancoLocal(montado.outbox);
  return montado;
}

beforeEach(async () => {
  db = usarBancoLocalDeTeste();
  await gravarPacote(pacote(ADMIN_A), { farmId: FAZENDA_A, userId: ADMIN_A });
  await gravarPacote(pacote(CAPATAZ_A), { farmId: FAZENDA_A, userId: CAPATAZ_A });
});

afterEach(() => {
  desligar();
  desligar = () => {};
});

describe('baixa otimista de estoque da batida', () => {
  it('soma ingredientes repetidos num efeito por insumo (como criar_batida)', () => {
    expect(efeitosDaBatida(batida([[MILHO, 100], [UREIA, 20], [MILHO, 50]]))).toEqual([
      { tipo: 'estoque_insumo', insumoId: MILHO, deltaKg: -150 },
      { tipo: 'estoque_insumo', insumoId: UREIA, deltaKg: -20 },
    ]);
  });

  it('batida offline baixa o estoque só no escopo de quem lançou, e a fila fica no sal-campo', async () => {
    const { outbox, ambiente } = montar();
    ambiente.internet = false;
    const item = await outbox.enfileirar('batida', batida([[MILHO, 100], [UREIA, 20], [MILHO, 50]]), {
      farmId: FAZENDA_A,
      usuarioId: ADMIN_A,
    });

    expect(await estoque(ESCOPO_ADMIN, MILHO)).toBe(850);
    expect(await estoque(ESCOPO_ADMIN, UREIA)).toBe(180);
    expect(((await lerLinha('supplement_ingredients', ESCOPO_ADMIN, MILHO)) as { _pendentes?: string[] } | undefined)?._pendentes).toEqual([item.id]);
    // Outro usuário no mesmo aparelho: intacto
    expect(await estoque(ESCOPO_CAPATAZ, MILHO)).toBe(1000);
    expect(await db.outbox.count()).toBe(1);
  });

  it('pacote novo do servidor: reaplica a baixa UMA vez; pacote sem o estoque (0040) não desconta de novo', async () => {
    const { outbox, ambiente } = montar();
    ambiente.internet = false;
    await outbox.enfileirar('batida', batida([[MILHO, 100]]), { farmId: FAZENDA_A, usuarioId: ADMIN_A });
    expect(await estoque(ESCOPO_ADMIN, MILHO)).toBe(900);

    // O servidor ainda não recebeu a batida: o pacote traz 1000. Reaplicada: 900.
    await gravarPacote(pacote(ADMIN_A, { milho: 1000 }), { farmId: FAZENDA_A, userId: ADMIN_A });
    expect(await estoque(ESCOPO_ADMIN, MILHO)).toBe(900);

    // Servidor de volta na 0040: o pacote não traz o estoque, as linhas ficam
    // (com a marca) e o reaplicador NÃO desconta outra vez.
    await gravarPacote(pacote(ADMIN_A, { semEstoque: true }), { farmId: FAZENDA_A, userId: ADMIN_A });
    expect(await estoque(ESCOPO_ADMIN, MILHO)).toBe(900);
    await gravarPacote(pacote(ADMIN_A, { semEstoque: true }), { farmId: FAZENDA_A, userId: ADMIN_A });
    expect(await estoque(ESCOPO_ADMIN, MILHO)).toBe(900);
  });

  it('enviada: a marca sai e o saldo fica; o pacote seguinte traz o saldo do servidor', async () => {
    const { outbox, ambiente } = montar();
    ambiente.internet = false;
    const item = await outbox.enfileirar('batida', batida([[MILHO, 100]]), { farmId: FAZENDA_A, usuarioId: ADMIN_A });

    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'BATIDA_CRIADA' }, error: null });
    ambiente.internet = true;
    await outbox.processarAgora();
    expect(mockSupabase.rpc).toHaveBeenCalledWith('criar_batida', {
      p_dados: expect.objectContaining({ idempotency_key: item.id }),
    });
    expect(await db.outbox.count()).toBe(0);
    const linha = await lerLinha('supplement_ingredients', ESCOPO_ADMIN, MILHO);
    expect(linha?.current_stock).toBe(900);
    expect((linha as { _pendentes?: string[] } | undefined)?._pendentes).toEqual([]);

    await gravarPacote(pacote(ADMIN_A, { milho: 900 }), { farmId: FAZENDA_A, userId: ADMIN_A });
    expect(await estoque(ESCOPO_ADMIN, MILHO)).toBe(900);
  });

  it('descartar devolve o estoque; corrigir troca a baixa', async () => {
    const { outbox, ambiente } = montar();
    ambiente.internet = false;
    const item = await outbox.enfileirar('batida', batida([[MILHO, 100]]), { farmId: FAZENDA_A, usuarioId: ADMIN_A });
    await outbox.corrigir(item.id, batida([[MILHO, 40], [UREIA, 10]]));
    expect(await estoque(ESCOPO_ADMIN, MILHO)).toBe(960);
    expect(await estoque(ESCOPO_ADMIN, UREIA)).toBe(190);

    await outbox.descartar(item.id);
    expect(await estoque(ESCOPO_ADMIN, MILHO)).toBe(1000);
    expect(await estoque(ESCOPO_ADMIN, UREIA)).toBe(200);
  });

  it('aparelho sem o estoque no pacote: a batida é guardada e nada quebra', async () => {
    await gravarPacote(criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A }), { farmId: FAZENDA_A, userId: ADMIN_A });
    await db.supplement_ingredients.clear();
    const { outbox, ambiente } = montar();
    ambiente.internet = false;
    await outbox.enfileirar('batida', batida([[MILHO, 100]]), { farmId: FAZENDA_A, usuarioId: ADMIN_A });
    expect(await estoque(ESCOPO_ADMIN, MILHO)).toBeUndefined();
    expect(await db.outbox.count()).toBe(1);
  });
});

describe('lotes no banco local', () => {
  it('morte offline desconta do lote; o pacote do servidor não desfaz (reaplica uma vez)', async () => {
    const { outbox, ambiente } = montar();
    ambiente.internet = false;
    await outbox.enfileirar('morte', morte(3), { farmId: FAZENDA_A, usuarioId: ADMIN_A });
    expect(await animais(ESCOPO_ADMIN)).toBe(37);

    await gravarPacote(pacote(ADMIN_A, { loteAnimais: 40 }), { farmId: FAZENDA_A, userId: ADMIN_A });
    expect(await animais(ESCOPO_ADMIN)).toBe(37);
    expect(await animais(ESCOPO_CAPATAZ)).toBe(40);
  });

  it('lançamento sem usuário usa quem está logado (identidade) para achar o escopo', async () => {
    const { outbox, ambiente } = montar();
    ambiente.internet = false;
    outbox.definirIdentidade(() => ({ farmId: FAZENDA_A, usuarioId: CAPATAZ_A }));
    const item = await outbox.enfileirar('morte', morte(1), { farmId: FAZENDA_A });
    expect(item.usuarioId).toBe(CAPATAZ_A);
    expect(await animais(ESCOPO_CAPATAZ)).toBe(39);
    expect(await animais(ESCOPO_ADMIN)).toBe(40);
  });

  it('identidade de outra fazenda não é usada', async () => {
    const { outbox, ambiente } = montar();
    ambiente.internet = false;
    outbox.definirIdentidade(() => ({ farmId: 'outra', usuarioId: CAPATAZ_A }));
    const item = await outbox.enfileirar('morte', morte(1), { farmId: FAZENDA_A });
    expect(item.usuarioId).toBeUndefined();
    expect(await animais(ESCOPO_CAPATAZ)).toBe(40);
  });
});

describe('contador de pendências por escopo (bancoLocal.contarPendencias)', () => {
  it('conta só os lançamentos do escopo, separando os com problema', async () => {
    const { outbox, ambiente } = montar();
    ambiente.internet = false;
    await outbox.enfileirar('morte', morte(1), { farmId: FAZENDA_A, usuarioId: ADMIN_A });
    await outbox.enfileirar('morte', morte(1), { farmId: FAZENDA_A, usuarioId: ADMIN_A });
    await outbox.enfileirar('morte', morte(1), { farmId: FAZENDA_A, usuarioId: CAPATAZ_A });

    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'QUANTIDADE_INSUFICIENTE', message: 'Sem animais' },
      error: null,
    });
    ambiente.internet = true;
    await outbox.processarAgora();

    expect(await contarPendenciasDoBancoLocal(ESCOPO_ADMIN)).toEqual({ aguardando: 0, comProblema: 2 });
    expect(await contarPendenciasDoBancoLocal(ESCOPO_CAPATAZ)).toEqual({ aguardando: 0, comProblema: 1 });
  });
});

describe('migração do banco antigo da outbox (maxima_outbox)', () => {
  const NOME = `maxima_outbox_teste_${Math.random().toString(36).slice(2)}`;

  it('traz os itens com os mesmos ids, ordem e estado, e só então apaga o banco antigo', async () => {
    const antigo = criarBancoOutbox(NOME);
    const base = { tentativas: 0, proximaTentativa: 0, farmId: FAZENDA_A, usuarioId: ADMIN_A };
    const itens: ItemOutbox[] = [
      { ...base, id: 'b1', seq: 1, tipo: 'batida', payload: batida([[MILHO, 100]]), estado: 'pendente', criadoEm: 1000 },
      {
        ...base, id: 'm1', seq: 2, tipo: 'morte', payload: morte(2), estado: 'falhou', criadoEm: 2000,
        erro: { classe: 'permanente', mensagem: 'Sem animais', codigo: 'QUANTIDADE_INSUFICIENTE', em: 2500 },
      },
      { ...base, id: 'm2', seq: 3, tipo: 'morte', payload: morte(1), estado: 'enviando', criadoEm: 3000, dependeDe: ['m1'] },
    ];
    await antigo.outbox.bulkAdd(itens);
    antigo.close();

    const { outbox } = montar();
    outbox.registrarMigradores([criarMigradorBancoOutboxAntigo(NOME)]);
    await outbox.migrar();

    const novos = await db.outbox.orderBy('seq').toArray();
    expect(novos.map((i) => [i.id, i.estado])).toEqual([
      ['b1', 'pendente'],
      ['m1', 'falhou'],
      ['m2', 'pendente'],
    ]);
    expect((novos[1] as unknown as ItemOutbox).erro).toMatchObject({ mensagem: 'Sem animais', codigo: 'QUANTIDADE_INSUFICIENTE' });
    expect((novos[2] as unknown as ItemOutbox).dependeDe).toEqual(['m1']);
    // Efeitos gravados no escopo
    expect(await estoque(ESCOPO_ADMIN, MILHO)).toBe(900);
    // m1 (falhou) e m2 (bloqueado por m1) não contam cabeças (#36): o lote fica com o valor do servidor.
    expect(await animais(ESCOPO_ADMIN)).toBe(40);

    // Rodar de novo não duplica (o banco antigo já foi apagado)
    await outbox.migrar();
    expect(await db.outbox.count()).toBe(3);
    const reaberto = criarBancoOutbox(NOME);
    expect(await reaberto.outbox.count()).toBe(0);
    reaberto.close();
  });

  it('sem banco antigo: nada a fazer e ele não é criado', async () => {
    const migrador = criarMigradorBancoOutboxAntigo(`inexistente_${Math.random().toString(36).slice(2)}`);
    expect(await migrador.ler()).toEqual([]);
  });
});
