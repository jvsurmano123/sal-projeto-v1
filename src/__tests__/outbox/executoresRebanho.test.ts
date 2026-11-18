/**
 * Executores da outbox do rebanho contra um supabase simulado, com os códigos
 * reais das RPCs (migrations 0030, 0034, 0037 e 0039).
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { resetIdbStore, mockSupabase } from '../setup';
import { executoresRebanho } from '@/lib/outbox/executores/rebanho';
import type {
  PayloadLoteCriar,
  PayloadLoteEditar,
  PayloadLoteExcluir,
  PayloadMorte,
  PayloadNascimento,
} from '@/lib/outbox/executores/rebanho';
import { ErroPermanente, ErroSemSessao, ErroTemporario } from '@/lib/outbox/erros';
import type { Executor, ItemOutbox } from '@/lib/outbox/tipos';

function executor(tipo: string): Executor {
  const e = executoresRebanho.find((x) => x.tipo === tipo);
  if (!e) throw new Error(`sem executor ${tipo}`);
  return e;
}

function item<P>(tipo: string, payload: P, id = 'item-1'): ItemOutbox<P> {
  return { id, seq: 1, tipo, payload, estado: 'enviando', tentativas: 0, proximaTentativa: 0, criadoEm: 0 };
}

const CTX = { tentativa: 1 };

async function rodar<P>(tipo: string, payload: P, id = 'item-1'): Promise<void> {
  return executor(tipo).executar(payload, item(tipo, payload, id), CTX);
}

function rpcResponde(data: unknown, error: unknown = null) {
  mockSupabase.rpc.mockResolvedValue({ data, error });
}

const ERRO_REDE = new TypeError('Failed to fetch');

const morte: PayloadMorte = {
  farm_id: 'fazenda-1',
  input: {
    lot_id: 'lote-1',
    quantity: 2,
    death_date: '2026-11-10',
    cause: 'doenca',
    idempotency_key: 'item-1',
  },
  registered_by: 'u1',
  registered_by_name: 'Peão',
  lote_nome: 'Recria',
};

const nascimento: PayloadNascimento = {
  farm_id: 'fazenda-1',
  input: {
    pasture_id: 'pasto-1',
    birth_date: '2026-11-11',
    details: [
      { breed_id: 'raca-1', sex: 'macho', quantity: 2 },
      { breed_id: 'raca-1', sex: 'femea', quantity: 1 },
    ],
    idempotency_key: 'item-1',
  },
  registered_by: 'u1',
  registered_by_name: 'Peão',
  lote_previsto_id: 'lote-1',
  pasto_nome: 'Baixada',
};

beforeEach(() => {
  resetIdbStore();
});

/** Casos comuns a toda RPC jsonb {success, code, message}. */
function codigosComuns(tipo: string, payload: unknown) {
  it('NAO_AUTENTICADO vira ErroSemSessao', async () => {
    rpcResponde({ success: false, code: 'NAO_AUTENTICADO', message: 'Usuário não autenticado.' });
    await expect(rodar(tipo, payload)).rejects.toBeInstanceOf(ErroSemSessao);
  });

  it('CONFLITO_TENTE_NOVAMENTE vira ErroTemporario', async () => {
    rpcResponde({ success: false, code: 'CONFLITO_TENTE_NOVAMENTE', message: 'Tente de novo.' });
    await expect(rodar(tipo, payload)).rejects.toBeInstanceOf(ErroTemporario);
  });

  it.each(['PERMISSAO_NEGADA', 'DADOS_INVALIDOS', 'LOTE_ARQUIVADO'])('%s vira ErroPermanente com a mensagem do banco', async (code) => {
    rpcResponde({ success: false, code, message: `Recusado: ${code}` });
    const erro = await rodar(tipo, payload).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.message).toBe(`Recusado: ${code}`);
    expect(erro.codigo).toBe(code);
  });

  it('erro de rede passa como está (o núcleo classifica como sem-rede)', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: null, error: ERRO_REDE });
    await expect(rodar(tipo, payload)).rejects.toBe(ERRO_REDE);
  });

  it('fetch que rejeita também passa como está', async () => {
    mockSupabase.rpc.mockRejectedValue(ERRO_REDE);
    await expect(rodar(tipo, payload)).rejects.toBe(ERRO_REDE);
  });

  it('resposta vazia vira ErroTemporario', async () => {
    rpcResponde(null);
    await expect(rodar(tipo, payload)).rejects.toBeInstanceOf(ErroTemporario);
  });
}

// ─── Morte ──────────────────────────────────────────────────────────────────

describe('executor morte', () => {
  it('chama registrar_morte com o id do item como chave de idempotência', async () => {
    rpcResponde({ success: true, code: 'MORTE_REGISTRADA', message: 'ok', id: 'm1' });
    await rodar('morte', morte, 'chave-do-item');
    expect(mockSupabase.rpc).toHaveBeenCalledWith(
      'registrar_morte',
      expect.objectContaining({
        p_farm_id: 'fazenda-1',
        p_lot_id: 'lote-1',
        p_quantity: 2,
        p_death_date: '2026-11-10',
        p_cause: 'doenca',
        p_idempotency_key: 'chave-do-item',
        p_breed_id: null,
        p_sex: null,
      }),
    );
  });

  it('IDEMPOTENT (reenvio) conta como sucesso', async () => {
    rpcResponde({ success: true, code: 'IDEMPOTENT', message: 'já processado' });
    await expect(rodar('morte', morte)).resolves.toBeUndefined();
  });

  it('LOT_NOT_FOUND vira ErroPermanente sem prefixo [RECUSADO]', async () => {
    rpcResponde({ success: false, code: 'LOT_NOT_FOUND', message: 'Lote nao encontrado nesta fazenda' });
    const erro = await rodar('morte', morte).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.message).toBe('Lote nao encontrado nesta fazenda');
    expect(erro.message).not.toMatch(/RECUSADO/);
  });

  it('lote ficaria negativo (23514 devolvido pela RPC) vira QUANTIDADE insuficiente permanente', async () => {
    rpcResponde({ success: false, code: '23514', message: 'new row for relation "lots" violates check constraint' });
    const erro = await rodar('morte', morte).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.message).toBe('O lote não tem animais suficientes para esta baixa.');
  });

  it('deadlock devolvido como SQLSTATE vira ErroTemporario', async () => {
    rpcResponde({ success: false, code: '40P01', message: 'deadlock detected' });
    await expect(rodar('morte', morte)).rejects.toBeInstanceOf(ErroTemporario);
  });

  codigosComuns('morte', morte);

  it('declara o lote usado, o efeito −n e a descrição', () => {
    const e = executor('morte');
    expect(e.entidadesUsadas?.(morte)).toEqual(['lote-1']);
    expect(e.efeitos?.(morte)).toEqual([{ tipo: 'animais_lote', loteId: 'lote-1', delta: -2 }]);
    expect(e.descrever(morte)).toBe('2 animais · Lote Recria · 10/11/2026');
    expect(e.rotulo).toBe('Morte');
  });

  it('validarCorrecao recusa quantidade inválida e aceita a correta', () => {
    const e = executor('morte');
    expect(e.validarCorrecao?.({ ...morte, input: { ...morte.input, quantity: 0 } })).toMatch(/quantidade/i);
    expect(e.validarCorrecao?.({ ...morte, input: { ...morte.input, quantity: 1.5 } })).toMatch(/quantidade/i);
    expect(e.validarCorrecao?.(morte)).toBeNull();
  });
});

// ─── Nascimento ────────────────────────────────────────────────────────────

describe('executor nascimento', () => {
  it('chama registrar_nascimento com o id do item e os detalhes', async () => {
    rpcResponde({ success: true, code: 'NASCIMENTO_REGISTRADO', message: 'ok', birth_id: 'b1', lot_id: 'lote-1' });
    await rodar('nascimento', nascimento, 'chave-n');
    expect(mockSupabase.rpc).toHaveBeenCalledWith('registrar_nascimento', {
      p_idempotency_key: 'chave-n',
      p_farm_id: 'fazenda-1',
      p_pasture_id: 'pasto-1',
      p_birth_date: '2026-11-11',
      p_details: [
        { breed_id: 'raca-1', sex: 'macho', quantity: 2 },
        { breed_id: 'raca-1', sex: 'femea', quantity: 1 },
      ],
      p_notes: null,
    });
  });

  it('IDEMPOTENT conta como sucesso', async () => {
    rpcResponde({ success: true, code: 'IDEMPOTENT', message: 'Nascimento já registrado anteriormente.' });
    await expect(rodar('nascimento', nascimento)).resolves.toBeUndefined();
  });

  it('NAO_ENCONTRADO (pasto excluído) é permanente', async () => {
    rpcResponde({ success: false, code: 'NAO_ENCONTRADO', message: 'Pasto não encontrado nesta fazenda.' });
    await expect(rodar('nascimento', nascimento)).rejects.toBeInstanceOf(ErroPermanente);
  });

  codigosComuns('nascimento', nascimento);

  it('com lote previsto: usa o lote e soma +n nele', () => {
    const e = executor('nascimento');
    expect(e.entidadesUsadas?.(nascimento)).toEqual(['lote-1']);
    expect(e.efeitos?.(nascimento)).toEqual([{ tipo: 'animais_lote', loteId: 'lote-1', delta: 3 }]);
    expect(e.descrever(nascimento)).toBe('3 bezerros · Pasto Baixada · 11/11/2026');
  });

  it('pasto vazio: lote provisório "Bezerros - <pasto>"; desconhecido: sem efeito', () => {
    const e = executor('nascimento');
    const [efeito] = e.efeitos?.({ ...nascimento, lote_previsto_id: null }) ?? [];
    expect(efeito).toMatchObject({
      tipo: 'lote_novo',
      lote: { pasture_id: 'pasto-1', animal_count: 3, name: 'Bezerros - Baixada', animal_category: 'bezerro' },
    });
    const semPrevisao = { ...nascimento };
    delete semPrevisao.lote_previsto_id;
    expect(e.efeitos?.(semPrevisao)).toEqual([]);
    expect(e.entidadesUsadas?.(semPrevisao)).toEqual([]);
  });

  it('validarCorrecao exige raça, sexo e quantidade inteira', () => {
    const e = executor('nascimento');
    const ruim = { ...nascimento, input: { ...nascimento.input, details: [{ breed_id: 'raca-1', sex: 'macho' as const, quantity: 0 }] } };
    expect(e.validarCorrecao?.(ruim)).not.toBeNull();
    expect(e.validarCorrecao?.(nascimento)).toBeNull();
  });
});

// ─── Lote: criar ───────────────────────────────────────────────────────────

describe('executor lote_criar', () => {
  const payload: PayloadLoteCriar = {
    lote: { id: 'lote-novo', farm_id: 'fazenda-1', name: 'Recria', pasture_id: 'pasto-1', animal_count: 30, _modo: 'x' },
  };

  function mockUpsert(error: unknown = null) {
    const upsert = vi.fn().mockResolvedValue({ data: null, error });
    mockSupabase.from.mockReturnValue({ upsert });
    return upsert;
  }

  it('insere com o id do cliente e ON CONFLICT (id) DO NOTHING (nunca regrava a contagem)', async () => {
    const upsert = mockUpsert();
    await rodar('lote_criar', payload, 'lote-novo');
    expect(mockSupabase.from).toHaveBeenCalledWith('lots');
    expect(upsert).toHaveBeenCalledWith(
      { id: 'lote-novo', farm_id: 'fazenda-1', name: 'Recria', pasture_id: 'pasto-1', animal_count: 30 },
      { onConflict: 'id', ignoreDuplicates: true },
    );
  });

  it('23505 da própria chave primária conta como sucesso', async () => {
    mockUpsert({ code: '23505', message: 'duplicate key value violates unique constraint "lots_pkey"' });
    await expect(rodar('lote_criar', payload)).resolves.toBeUndefined();
  });

  it('23505 de lots_um_ativo_por_pasto é permanente com a orientação ao usuário', async () => {
    mockUpsert({ code: '23505', message: 'duplicate key value violates unique constraint "lots_um_ativo_por_pasto"' });
    const erro = await rodar('lote_criar', payload).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.message).toBe('Este pasto já tem um lote ativo. Transfira ou arquive o lote atual antes.');
  });

  it('RLS (42501) é permanente', async () => {
    mockUpsert({ code: '42501', message: 'new row violates row-level security policy' });
    await expect(rodar('lote_criar', payload)).rejects.toBeInstanceOf(ErroPermanente);
  });

  it('erro de rede passa como está', async () => {
    mockUpsert(ERRO_REDE);
    await expect(rodar('lote_criar', payload)).rejects.toBe(ERRO_REDE);
  });

  it('cria a entidade do lote e o efeito lote_novo', () => {
    const e = executor('lote_criar');
    expect(e.entidadesCriadas?.(payload)).toEqual(['lote-novo']);
    expect(e.efeitos?.(payload)).toEqual([
      { tipo: 'lote_novo', lote: expect.objectContaining({ id: 'lote-novo', animal_count: 30 }) },
    ]);
    expect(e.descrever(payload)).toBe('Lote Recria · 30 animais');
  });
});

// ─── Lote: editar ──────────────────────────────────────────────────────────

describe('executor lote_editar', () => {
  const payload: PayloadLoteEditar = {
    lote_id: 'lote-1',
    farm_id: 'fazenda-1',
    campos: { name: ' Engorda ', supplement_id: 'none', animal_count: 999, pastures: { name: 'x' } },
    nome: 'Recria',
  };

  function mockUpdate(
    resposta: { data?: unknown; error?: unknown } = { data: [{ id: 'lote-1' }], error: null },
    contagemAtual: number | null = 10,
  ) {
    const select = vi.fn().mockResolvedValue({ data: resposta.data ?? null, error: resposta.error ?? null });
    const eq = vi.fn(() => ({ select }));
    const update = vi.fn((_valores?: Record<string, unknown>) => ({ eq }));
    // leitura da contagem atual: from('lots').select('animal_count').eq('id', x).maybeSingle()
    const maybeSingle = vi.fn().mockResolvedValue({
      data: contagemAtual === null ? null : { animal_count: contagemAtual },
      error: null,
    });
    const eqLeitura = vi.fn(() => ({ maybeSingle }));
    const selectLeitura = vi.fn(() => ({ eq: eqLeitura }));
    mockSupabase.from.mockReturnValue({ update, select: selectLeitura });
    return { update, eq, select, selectLeitura, maybeSingle };
  }

  it('update NUNCA manda animal_count (nem joins), com nome aparado e none → null', async () => {
    const { update, eq } = mockUpdate();
    await rodar('lote_editar', payload);
    expect(update).toHaveBeenCalledWith({ name: 'Engorda', supplement_id: null });
    expect(update.mock.calls[0][0]).not.toHaveProperty('animal_count');
    expect(eq).toHaveBeenCalledWith('id', 'lote-1');
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('com ajuste de quantidade: update sem animal_count e depois ajustar_quantidade_lote com o saldo absoluto', async () => {
    const { update } = mockUpdate();
    rpcResponde({ success: true, code: 'QUANTIDADE_AJUSTADA', message: 'Quantidade ajustada de 10 para 12.' });
    await rodar('lote_editar', { ...payload, ajuste_quantidade: { nova_quantidade: 12, motivo: ' contagem ' } });
    expect(update.mock.calls[0][0]).not.toHaveProperty('animal_count');
    expect(mockSupabase.rpc).toHaveBeenCalledWith('ajustar_quantidade_lote', {
      p_lot_id: 'lote-1',
      p_nova_quantidade: 12,
      p_motivo: 'contagem',
    });
  });

  it('ajuste recusado (LOTE_ARQUIVADO / PERMISSAO_NEGADA) é permanente', async () => {
    mockUpdate();
    rpcResponde({ success: false, code: 'PERMISSAO_NEGADA', message: 'Só administrador ou capataz do retiro pode ajustar a quantidade.' });
    await expect(
      rodar('lote_editar', { ...payload, ajuste_quantidade: { nova_quantidade: 12, motivo: 'contagem' } }),
    ).rejects.toBeInstanceOf(ErroPermanente);
  });

  it('ajuste: NAO_AUTENTICADO → sem sessão; CONFLITO → temporário', async () => {
    mockUpdate();
    rpcResponde({ success: false, code: 'NAO_AUTENTICADO', message: 'x' });
    await expect(
      rodar('lote_editar', { ...payload, ajuste_quantidade: { nova_quantidade: 12, motivo: 'm' } }),
    ).rejects.toBeInstanceOf(ErroSemSessao);
    rpcResponde({ success: false, code: 'CONFLITO_TENTE_NOVAMENTE', message: 'x' });
    await expect(
      rodar('lote_editar', { ...payload, ajuste_quantidade: { nova_quantidade: 12, motivo: 'm' } }),
    ).rejects.toBeInstanceOf(ErroTemporario);
  });

  it('só ajuste (sem campos): não faz update', async () => {
    const { update } = mockUpdate();
    rpcResponde({ success: true, code: 'QUANTIDADE_AJUSTADA', message: 'ok' });
    await rodar('lote_editar', { lote_id: 'lote-1', campos: { animal_count: 5 }, ajuste_quantidade: { nova_quantidade: 5, motivo: 'm' } });
    expect(update).not.toHaveBeenCalled();
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);
  });

  it('mudar para pasto ocupado (23505 do índice) é permanente', async () => {
    mockUpdate({ error: { code: '23505', message: 'duplicate key value violates unique constraint "lots_um_ativo_por_pasto"' } });
    const erro = await rodar('lote_editar', { lote_id: 'lote-1', campos: { pasture_id: 'pasto-2' } }).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.message).toMatch(/já tem um lote ativo/);
  });

  it('lote que não existe mais (nenhuma linha alterada) é permanente', async () => {
    mockUpdate({ data: [] });
    const erro = await rodar('lote_editar', payload).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.codigo).toBe('NAO_ENCONTRADO');
  });

  it('erro de rede passa como está', async () => {
    mockUpdate({ error: ERRO_REDE });
    await expect(rodar('lote_editar', payload)).rejects.toBe(ERRO_REDE);
  });

  it('usa o lote e declara lote_alterado sem animal_count (com ajuste, o saldo novo)', () => {
    const e = executor('lote_editar');
    expect(e.entidadesUsadas?.(payload)).toEqual(['lote-1']);
    expect(e.efeitos?.(payload)).toEqual([
      { tipo: 'lote_alterado', loteId: 'lote-1', campos: { name: 'Engorda', supplement_id: null } },
    ]);
    const comAjuste = { ...payload, ajuste_quantidade: { nova_quantidade: 7, motivo: 'm' } };
    expect(e.efeitos?.(comAjuste)[0]).toMatchObject({ campos: { animal_count: 7 } });
    expect(e.descrever(comAjuste)).toBe('Lote Engorda · quantidade para 7');
  });

  describe('ajuste de quantidade com quantidade_base (conflito)', () => {
    const ajuste = { nova_quantidade: 12, motivo: 'contagem', quantidade_base: 10 };

    it('base confere com o servidor: atualiza campos e chama a RPC', async () => {
      const { update, selectLeitura } = mockUpdate(undefined, 10);
      rpcResponde({ success: true, code: 'QUANTIDADE_AJUSTADA', message: 'ok' });
      await rodar('lote_editar', { ...payload, ajuste_quantidade: ajuste });
      expect(selectLeitura).toHaveBeenCalledWith('animal_count');
      expect(update).toHaveBeenCalledTimes(1);
      expect(mockSupabase.rpc).toHaveBeenCalledWith('ajustar_quantidade_lote', {
        p_lot_id: 'lote-1',
        p_nova_quantidade: 12,
        p_motivo: 'contagem',
      });
    });

    it('base diferente da contagem atual: CONFLITO_QUANTIDADE permanente, sem update nem RPC', async () => {
      const { update } = mockUpdate(undefined, 8);
      const erro = await rodar('lote_editar', { ...payload, ajuste_quantidade: ajuste }).catch((e) => e);
      expect(erro).toBeInstanceOf(ErroPermanente);
      expect(erro.codigo).toBe('CONFLITO_QUANTIDADE');
      expect(erro.message).toBe('O lote mudou desde que você abriu o formulário; revise a contagem.');
      expect(update).not.toHaveBeenCalled();
      expect(mockSupabase.rpc).not.toHaveBeenCalled();
    });

    it('item anterior falho (morte de 2 cabeças) nunca chegou ao servidor: não é conflito', async () => {
      // base 10 veio da visão otimista (servidor 12 − 2 da morte pendente); a morte falhou, servidor segue em 12
      mockUpdate(undefined, 12);
      const ctx = {
        tentativa: 1,
        efeitosDeFalhosAnteriores: async () => [{ tipo: 'animais_lote' as const, loteId: 'lote-1', delta: -2 }],
      };
      const ajusteComBase = { nova_quantidade: 20, motivo: 'contagem', quantidade_base: 10 };
      rpcResponde({ success: true, code: 'QUANTIDADE_AJUSTADA', message: 'ok' });
      await executor('lote_editar').executar(
        { ...payload, ajuste_quantidade: ajusteComBase },
        item('lote_editar', payload, 'item-2'),
        ctx,
      );
      expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);
    });

    it('falho anterior de OUTRO lote não explica a diferença: continua conflito', async () => {
      mockUpdate(undefined, 8);
      const ctx = {
        tentativa: 1,
        efeitosDeFalhosAnteriores: async () => [{ tipo: 'animais_lote' as const, loteId: 'outro', delta: -2 }],
      };
      const erro = await executor('lote_editar')
        .executar({ ...payload, ajuste_quantidade: ajuste }, item('lote_editar', payload, 'item-2'), ctx)
        .catch((e: unknown) => e);
      expect((erro as { codigo?: string }).codigo).toBe('CONFLITO_QUANTIDADE');
    });

    it('servidor já está na nova quantidade (reenvio): não chama a RPC, mas aplica os campos', async () => {
      const { update } = mockUpdate(undefined, 12);
      await rodar('lote_editar', { ...payload, ajuste_quantidade: ajuste });
      expect(mockSupabase.rpc).not.toHaveBeenCalled();
      expect(update).toHaveBeenCalledTimes(1);
    });

    it('já na nova quantidade vence a checagem de base (base diferente, mas ajuste já aplicado)', async () => {
      mockUpdate(undefined, 12);
      await rodar('lote_editar', { ...payload, ajuste_quantidade: { ...ajuste, quantidade_base: 5 } });
      expect(mockSupabase.rpc).not.toHaveBeenCalled();
    });

    it('item antigo sem quantidade_base: comportamento antigo (chama a RPC)', async () => {
      const { update } = mockUpdate(undefined, 3);
      rpcResponde({ success: true, code: 'QUANTIDADE_AJUSTADA', message: 'ok' });
      await rodar('lote_editar', { ...payload, ajuste_quantidade: { nova_quantidade: 12, motivo: 'contagem' } });
      expect(update).toHaveBeenCalledTimes(1);
      expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);
    });

    it('validarCorrecao não exige quantidade_base', () => {
      const e = executor('lote_editar');
      expect(e.validarCorrecao?.({ ...payload, ajuste_quantidade: { nova_quantidade: 3, motivo: 'm' } })).toBeNull();
    });
  });

  it('validarCorrecao exige motivo e quantidade válida no ajuste', () => {
    const e = executor('lote_editar');
    expect(e.validarCorrecao?.({ ...payload, ajuste_quantidade: { nova_quantidade: -1, motivo: 'm' } })).not.toBeNull();
    expect(e.validarCorrecao?.({ ...payload, ajuste_quantidade: { nova_quantidade: 3, motivo: ' ' } })).not.toBeNull();
    expect(e.validarCorrecao?.(payload)).toBeNull();
  });
});

// ─── Lote: excluir ─────────────────────────────────────────────────────────

describe('executor lote_excluir', () => {
  const payload: PayloadLoteExcluir = {
    lote_id: 'lote-1',
    farm_id: 'fazenda-1',
    motivo: ' Vendido ',
    zerar_animais: true,
    nome: 'Recria',
  };

  it('chama excluir_lote com motivo aparado e a confirmação de zerar', async () => {
    rpcResponde({ success: true, code: 'LOTE_ARQUIVADO', message: 'Lote arquivado.', arquivado: true });
    await rodar('lote_excluir', payload);
    expect(mockSupabase.rpc).toHaveBeenCalledWith('excluir_lote', {
      p_lot_id: 'lote-1',
      p_motivo: 'Vendido',
      p_zerar_animais: true,
    });
  });

  it.each(['LOTE_EXCLUIDO', 'LOTE_ARQUIVADO', 'LOTE_JA_ARQUIVADO'])('%s é sucesso', async (code) => {
    rpcResponde({ success: true, code, message: 'ok' });
    await expect(rodar('lote_excluir', payload)).resolves.toBeUndefined();
  });

  it('LOTE_NAO_ENCONTRADO conta como feito (já não existe)', async () => {
    rpcResponde({ success: false, code: 'LOTE_NAO_ENCONTRADO', message: 'Lote não encontrado.' });
    await expect(rodar('lote_excluir', payload)).resolves.toBeUndefined();
  });

  it('LOTE_COM_ANIMAIS é permanente (vai para Pendências com problema)', async () => {
    rpcResponde({ success: false, code: 'LOTE_COM_ANIMAIS', message: 'O lote ainda tem animais.' });
    await expect(rodar('lote_excluir', { ...payload, zerar_animais: false })).rejects.toBeInstanceOf(ErroPermanente);
  });

  codigosComuns('lote_excluir', payload);

  it('usa o lote e declara lote_removido', () => {
    const e = executor('lote_excluir');
    expect(e.entidadesUsadas?.(payload)).toEqual(['lote-1']);
    expect(e.efeitos?.(payload)).toEqual([{ tipo: 'lote_removido', loteId: 'lote-1' }]);
    expect(e.descrever(payload)).toBe('Lote Recria · arquivar zerando os animais');
  });
});

// ─── Reversão de nascimento ────────────────────────────────────────────────

describe('executor nascimento_reverter', () => {
  it('chama reverter_nascimento; NAO_ENCONTRADO conta como feito', async () => {
    rpcResponde({ success: true, code: 'NASCIMENTO_REVERTIDO', message: 'ok' });
    await rodar('nascimento_reverter', { birth_id: 'b1' });
    expect(mockSupabase.rpc).toHaveBeenCalledWith('reverter_nascimento', { p_birth_id: 'b1' });
    rpcResponde({ success: false, code: 'NAO_ENCONTRADO', message: 'Nascimento não encontrado.' });
    await expect(rodar('nascimento_reverter', { birth_id: 'b1' })).resolves.toBeUndefined();
  });

  it('QUANTIDADE_INSUFICIENTE é permanente', async () => {
    rpcResponde({ success: false, code: 'QUANTIDADE_INSUFICIENTE', message: 'O lote tem 1 animais e o nascimento registrou 3.' });
    await expect(rodar('nascimento_reverter', { birth_id: 'b1' })).rejects.toBeInstanceOf(ErroPermanente);
  });
});

describe('registro', () => {
  it('um executor por tipo, com os cinco tipos do rebanho', () => {
    const tipos = executoresRebanho.map((e) => e.tipo);
    expect(new Set(tipos).size).toBe(tipos.length);
    expect(tipos).toEqual(
      expect.arrayContaining(['morte', 'nascimento', 'lote_criar', 'lote_editar', 'lote_excluir']),
    );
  });
});
