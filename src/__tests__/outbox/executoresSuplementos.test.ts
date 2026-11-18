/**
 * Executores da outbox: suplemento, batida, confinamento e reposição.
 * Cada um contra o mock do supabase, com os códigos reais das RPCs (0036/0039)
 * e do Postgres/PostgREST.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mockSupabase } from '../setup';
import {
  executoresSuplementosConfinamentoReposicao,
  type PayloadBatida,
  type PayloadPeriodo,
  type PayloadSuplemento,
} from '@/lib/outbox/executores/suplementosConfinamentoReposicao';
import { ErroPermanente, ErroSemSessao, ErroTemporario } from '@/lib/outbox/erros';
import type { Executor, ItemOutbox } from '@/lib/outbox/tipos';
import { classificarErroDeSync, classificarErroOutbox } from '@/lib/outbox/classificacao';

function executor(tipo: string): Executor {
  const e = executoresSuplementosConfinamentoReposicao.find((x) => x.tipo === tipo);
  if (!e) throw new Error(`sem executor ${tipo}`);
  return e;
}

function item<P>(tipo: string, payload: P, id = 'item-1'): ItemOutbox<P> {
  return {
    id, seq: 1, tipo, payload, estado: 'enviando', tentativas: 0, proximaTentativa: 0, criadoEm: 0,
  };
}

async function executar<P>(tipo: string, payload: P, id = 'item-1') {
  return executor(tipo).executar(payload, item(tipo, payload, id), { tentativa: 1 });
}

/** Simula a fila de chamadas `from(tabela).insert/upsert/delete().eq()`. */
function mockTabela(resultado: { error: unknown }) {
  const eq = vi.fn().mockResolvedValue(resultado);
  const api = {
    insert: vi.fn().mockResolvedValue(resultado),
    upsert: vi.fn().mockResolvedValue(resultado),
    delete: vi.fn(() => ({ eq })),
    eq,
  };
  mockSupabase.from.mockReturnValue(api);
  return api;
}

const erroDeRede = { message: 'TypeError: Failed to fetch', code: '' };

beforeEach(() => {
  mockSupabase.from.mockReset();
  mockSupabase.rpc.mockReset();
  Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true });
});

it('exporta os 4 tipos, cada um uma vez', () => {
  expect(executoresSuplementosConfinamentoReposicao.map((e) => e.tipo).sort()).toEqual(
    ['batida', 'confinamento', 'reposicao', 'suplemento'],
  );
});

// ─── Batida ────────────────────────────────────────────────────────────────

describe('executor batida (criar_batida)', () => {
  const batida: PayloadBatida = {
    farm_id: 'farm-1',
    supplement_id: 'supp-1',
    batch_name: 'Batida 7',
    batch_date: '2026-11-17',
    total_cost: 100,
    bags_produced: 4,
    bag_weight_kg: 25,
    notes: null,
    created_by: 'user-1',
    ingredients: [{ ingredient_id: 'ing-1', quantity_used: 100, unit_cost_at_time: 1000 }],
  };

  it('sucesso: envia p_dados com idempotency_key = id do item, farm_id e created_by', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'BATIDA_CRIADA', batch_id: 'b-1' }, error: null,
    });
    await expect(executar('batida', batida, 'chave-123')).resolves.toBeUndefined();
    const [nome, params] = mockSupabase.rpc.mock.calls[0];
    expect(nome).toBe('criar_batida');
    expect(params.p_dados.idempotency_key).toBe('chave-123');
    expect(params.p_dados.farm_id).toBe('farm-1');
    expect(params.p_dados.created_by).toBe('user-1');
    expect(params.p_dados.ingredients).toEqual(batida.ingredients);
  });

  it('reenvio com a mesma chave (IDEMPOTENT) é sucesso', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'IDEMPOTENT', idempotent: true, batch_id: 'b-1' }, error: null,
    });
    await expect(executar('batida', batida)).resolves.toBeUndefined();
  });

  it.each([
    ['ESTOQUE_INSUFICIENTE', 'Estoque insuficiente de MILHO: disponível 10, necessário 100.'],
    ['DADOS_INVALIDOS', 'Suplemento não encontrado nesta fazenda.'],
    ['INGREDIENTE_NAO_ENCONTRADO', 'Ingrediente não encontrado nesta fazenda.'],
    ['PERMISSAO_NEGADA', 'A batida precisa ser da sua fazenda e registrada no seu nome.'],
  ])('%s → ErroPermanente com a mensagem do servidor (vai para Pendências)', async (code, message) => {
    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code, message }, error: null });
    const erro = await executar('batida', batida).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.message).toBe(message);
    expect(erro.codigo).toBe(code);
  });

  it('NAO_AUTENTICADO → ErroSemSessao (espera sessão, sem contar tentativa)', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'NAO_AUTENTICADO', message: 'Usuário não autenticado.' }, error: null,
    });
    const erro = await executar('batida', batida).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroSemSessao);
    expect(erro.message).toBe('Usuário não autenticado.');
  });

  it('CONFLITO_TENTE_NOVAMENTE → ErroTemporario', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'CONFLITO_TENTE_NOVAMENTE', message: 'Tente de novo.' }, error: null,
    });
    const erro = await executar('batida', batida).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroTemporario);
    expect(erro.codigo).toBe('CONFLITO_TENTE_NOVAMENTE');
  });

  it('erro de rede segue cru e o núcleo classifica como sem-rede', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: null, error: erroDeRede });
    const erro = await executar('batida', batida).catch((e) => e);
    expect(erro).not.toBeInstanceOf(ErroPermanente);
    expect(classificarErroDeSync(erro)).toBe('sem-rede');
  });

  it('JWT expirado (PGRST301) → ErroSemSessao; resposta vazia → ErroTemporario', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST301', message: 'JWT expired' } });
    expect(await executar('batida', batida).catch((e) => e)).toBeInstanceOf(ErroSemSessao);

    mockSupabase.rpc.mockResolvedValue({ data: null, error: null });
    expect(await executar('batida', batida).catch((e) => e)).toBeInstanceOf(ErroTemporario);
  });

  it('usa o suplemento (dependência automática de suplemento criado offline)', () => {
    expect(executor('batida').entidadesUsadas!(batida)).toEqual(['supp-1']);
  });

  it('descreve nome, kg e data', () => {
    expect(executor('batida').descrever(batida)).toBe('Batida 7 · 100 kg · 17/11/2026');
  });

  it('validarCorrecao confere as quantidades', () => {
    const v = executor('batida').validarCorrecao!;
    expect(v(batida)).toBeNull();
    expect(v({ ...batida, ingredients: [] })).toMatch(/ao menos 1 ingrediente/);
    expect(v({ ...batida, ingredients: [{ ingredient_id: 'ing-1', quantity_used: 0, unit_cost_at_time: 1 }] }))
      .toMatch(/maior que zero/);
    expect(v({ ...batida, ingredients: [{ ingredient_id: 'ing-1', quantity_used: Number.NaN, unit_cost_at_time: 1 }] }))
      .toMatch(/maior que zero/);
    expect(v({ ...batida, bag_weight_kg: 0 })).toMatch(/peso do saco/);
    expect(v({ ...batida, supplement_id: '' })).toMatch(/suplemento/);
  });
});

// ─── Suplemento ────────────────────────────────────────────────────────────

describe('executor suplemento', () => {
  const criar: PayloadSuplemento = {
    acao: 'criar', id: 'supp-1', farm_id: 'farm-1', name: ' Proteinado ', consumption_g_day: 300,
  };
  const excluir: PayloadSuplemento = { acao: 'excluir', id: 'supp-1', nome: 'Proteinado' };

  it('criar: insert com o id do cliente', async () => {
    const api = mockTabela({ error: null });
    await executar('suplemento', criar);
    expect(mockSupabase.from).toHaveBeenCalledWith('supplements');
    expect(api.insert).toHaveBeenCalledWith({
      id: 'supp-1', farm_id: 'farm-1', name: 'Proteinado', consumption_g_day: 300,
    });
    expect(api.upsert).not.toHaveBeenCalled();
  });

  it('criar: 23505 do próprio id = já subiu → sucesso', async () => {
    mockTabela({ error: { code: '23505', message: 'duplicate key value violates unique constraint "supplements_pkey"' } });
    await expect(executar('suplemento', criar)).resolves.toBeUndefined();
  });

  it('criar: 23505 de OUTRA constraint (ex.: nome repetido) não é "já subiu": continua permanente', async () => {
    mockTabela({
      error: {
        code: '23505',
        message: 'duplicate key value violates unique constraint "supplements_farm_id_name_key"',
        details: 'Key (farm_id, name)=(farm-1, Proteinado) already exists.',
      },
      status: 409,
    });
    const erro = await executar('suplemento', criar).catch((e) => e);
    expect(erro).toBeInstanceOf(Error);
    expect(classificarErroOutbox(erro)).toBe('permanente');
  });

  it('criar: 23505 da PK também é reconhecido pelo detalhe Key (id)', async () => {
    mockTabela({ error: { code: '23505', message: 'duplicate key', details: 'Key (id)=(supp-1) already exists.' } });
    await expect(executar('suplemento', criar)).resolves.toBeUndefined();
  });

  it('RLS (42501) → ErroPermanente; 23502 → ErroPermanente', async () => {
    mockTabela({ error: { code: '42501', message: 'new row violates row-level security policy' } });
    const e1 = await executar('suplemento', criar).catch((e) => e);
    expect(e1).toBeInstanceOf(ErroPermanente);
    expect(e1.codigo).toBe('42501');

    mockTabela({ error: { code: '23502', message: 'null value in column "name"' } });
    expect(await executar('suplemento', criar).catch((e) => e)).toBeInstanceOf(ErroPermanente);
  });

  it('JWT expirado → ErroSemSessao; rede → cru (sem-rede); 5xx → temporário', async () => {
    mockTabela({ error: { code: 'PGRST301', message: 'JWT expired' } });
    expect(await executar('suplemento', criar).catch((e) => e)).toBeInstanceOf(ErroSemSessao);

    mockTabela({ error: erroDeRede });
    const rede = await executar('suplemento', criar).catch((e) => e);
    expect(rede).not.toBeInstanceOf(ErroPermanente);
    expect(classificarErroDeSync(rede)).toBe('sem-rede');

    mockTabela({ error: { code: '', message: 'Bad gateway', status: 502 } });
    const e5 = await executar('suplemento', criar).catch((e) => e);
    expect(e5).not.toBeInstanceOf(ErroPermanente);
    expect(classificarErroDeSync(e5)).toBe('temporario');
  });

  it('excluir: delete por id; em uso (23503) → ErroPermanente com motivo claro', async () => {
    const api = mockTabela({ error: null });
    await executar('suplemento', excluir);
    expect(api.delete).toHaveBeenCalled();
    expect(api.eq).toHaveBeenCalledWith('id', 'supp-1');

    mockTabela({ error: { code: '23503', message: 'violates foreign key constraint' } });
    const erro = await executar('suplemento', excluir).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.message).toMatch(/em uso/);
  });

  it('criar declara a entidade criada; excluir declara a usada', () => {
    const e = executor('suplemento');
    expect(e.entidadesCriadas!(criar)).toEqual(['supp-1']);
    expect(e.entidadesUsadas!(excluir)).toEqual(['supp-1']);
    expect(e.descrever(criar)).toBe('Cadastro:  Proteinado ');
    expect(e.validarCorrecao!({ ...criar, name: '  ' })).toMatch(/nome/);
  });
});

// ─── Confinamento e reposição ──────────────────────────────────────────────

describe.each([
  ['confinamento', 'confinement_data'],
  ['reposicao', 'replacement_data'],
])('executor %s', (tipo, tabela) => {
  const salvar: PayloadPeriodo = {
    acao: 'salvar',
    dados: {
      farm_id: 'farm-1', retiro_id: 'ret-1', year: 2026, month: 7, num_animals: 50,
      id: 'reg-1', created_at: 'x', campo_estranho: 1,
    },
  };

  it('salvar: upsert pelo id do registro (editar nunca vira outro período), sem campos desconhecidos', async () => {
    const api = mockTabela({ error: null });
    await executar(tipo, salvar);
    expect(mockSupabase.from).toHaveBeenCalledWith(tabela);
    const [linha, opcoes] = api.upsert.mock.calls[0];
    expect(opcoes).toEqual({ onConflict: 'id' });
    expect(linha).toMatchObject({ id: 'reg-1', farm_id: 'farm-1', retiro_id: 'ret-1', year: 2026, month: 7, num_animals: 50 });
    expect(linha).not.toHaveProperty('created_at');
    expect(linha).not.toHaveProperty('campo_estranho');
  });

  it('item antigo migrado sem id: upsert pela chave do período', async () => {
    const api = mockTabela({ error: null });
    const semId: Record<string, unknown> = { ...(salvar.acao === 'salvar' ? salvar.dados : {}) };
    delete semId.id;
    await executar(tipo, { acao: 'salvar', dados: semId } as PayloadPeriodo);
    const [linha, opcoes] = api.upsert.mock.calls[0];
    expect(opcoes).toEqual({ onConflict: 'farm_id,retiro_id,year,month' });
    expect(linha).not.toHaveProperty('id');
  });

  it('período de destino ocupado por OUTRO lançamento (23505) → ErroPermanente PERIODO_OCUPADO', async () => {
    mockTabela({ error: { code: '23505', message: 'duplicate key value violates unique constraint' } });
    const erro = await executar(tipo, salvar).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.codigo).toBe('PERIODO_OCUPADO');
    expect(erro.message).toMatch(/07\/2026/);
  });

  it('reenviar o mesmo item faz o mesmo upsert (idempotente)', async () => {
    const api = mockTabela({ error: null });
    await executar(tipo, salvar);
    await executar(tipo, salvar);
    expect(api.upsert.mock.calls[0]).toEqual(api.upsert.mock.calls[1]);
  });

  it('retiro inexistente (23503) e RLS (42501) → ErroPermanente', async () => {
    mockTabela({ error: { code: '23503', message: 'violates foreign key constraint' } });
    expect(await executar(tipo, salvar).catch((e) => e)).toBeInstanceOf(ErroPermanente);
    mockTabela({ error: { code: '42501', message: 'permission denied' } });
    expect(await executar(tipo, salvar).catch((e) => e)).toBeInstanceOf(ErroPermanente);
  });

  it('JWT expirado → ErroSemSessao; rede → sem-rede', async () => {
    mockTabela({ error: { code: 'PGRST301', message: 'JWT expired' } });
    expect(await executar(tipo, salvar).catch((e) => e)).toBeInstanceOf(ErroSemSessao);
    mockTabela({ error: erroDeRede });
    expect(classificarErroDeSync(await executar(tipo, salvar).catch((e) => e))).toBe('sem-rede');
  });

  it('excluir: delete por id (apagar de novo é sucesso)', async () => {
    const api = mockTabela({ error: null });
    await executar(tipo, { acao: 'excluir', id: 'linha-9' });
    expect(api.eq).toHaveBeenCalledWith('id', 'linha-9');
  });

  it('descreve e valida', () => {
    const e = executor(tipo);
    expect(e.descrever(salvar)).toBe('07/2026 · 50 animais');
    expect(e.validarCorrecao!(salvar)).toBeNull();
    expect(e.validarCorrecao!({ acao: 'salvar', dados: { ...salvar.dados, month: 13 } } as PayloadPeriodo)).toMatch(/Mês/);
    expect(e.validarCorrecao!({ acao: 'salvar', dados: { ...salvar.dados, num_animals: 0 } } as PayloadPeriodo)).toMatch(/animais/);
  });
});
