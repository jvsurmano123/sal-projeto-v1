/**
 * Executores da outbox: abastecimento (insert em `distributions`) e
 * transferência (RPC `executar_transferencia`), contra o supabase simulado,
 * com os códigos reais do servidor.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { resetIdbStore, mockSupabase } from '../setup';
import { ErroPermanente, ErroSemSessao, ErroTemporario } from '@/lib/outbox/erros';
import type { ItemOutbox } from '@/lib/outbox/tipos';
import {
  executoresCampoETransferencia,
  executorAbastecimento,
  executorTransferencia,
  resultadoDaTransferencia,
  validarAbastecimento,
  validarTransferencia,
  type PayloadAbastecimento,
  type PayloadTransferencia,
} from '@/lib/outbox/executores/campoETransferencia';

function item<P>(id: string, tipo: string, payload: P, extra: Partial<ItemOutbox<P>> = {}): ItemOutbox<P> {
  return {
    id,
    seq: 1,
    tipo,
    payload,
    estado: 'enviando',
    tentativas: 0,
    proximaTentativa: 0,
    criadoEm: Date.now(),
    ...extra,
  };
}

const ctx = { tentativa: 1 };

function abastecimento(over: Partial<PayloadAbastecimento> = {}): PayloadAbastecimento {
  return {
    lot_id: 'lote-1',
    amount_delivered_kg: 75,
    delivery_date: '2026-11-17T12:00:00.000Z',
    cocho_quality: 'good',
    has_reservoir: false,
    cocho_bags_added: 3,
    notes: null,
    delivered_by: 'peao-1',
    farm_id: 'farm-1',
    pasture_id: 'pasto-1',
    pasto_nome: 'Pasto 1',
    ...over,
  };
}

function transferencia(over: Partial<PayloadTransferencia> = {}): PayloadTransferencia {
  return {
    id: 'tr-1',
    pasture_origem_id: 'pasto-a',
    pasture_origem_nome: 'Pasto A',
    farm_id: 'farm-1',
    tipo: 'parcial',
    quantidade_total: 10,
    destinos: [
      { pasture_destino_id: 'pasto-b', pasture_destino_nome: 'Pasto B', quantidade: 6, lote_destino_id: 'lote-b', pasto_vazio: false },
      { pasture_destino_id: 'pasto-c', pasture_destino_nome: 'Pasto C', quantidade: 4, pasto_vazio: true, nome_lote: 'Novo' },
    ],
    usuario_id: 'peao-1',
    usuario_nome: 'Peão',
    lote_origem_id: 'lote-a',
    lote_origem_nome: 'Recria',
    status: 'pendente',
    created_at: '2026-11-17T10:00:00.000Z',
    ...over,
  };
}

let insert: ReturnType<typeof vi.fn>;

beforeEach(() => {
  resetIdbStore();
  insert = vi.fn().mockResolvedValue({ error: null, status: 201 });
  mockSupabase.from.mockReturnValue({ insert });
});

describe('executoresCampoETransferencia', () => {
  it('exporta exatamente os tipos abastecimento e transferencia', () => {
    expect(executoresCampoETransferencia.map((e) => e.tipo)).toEqual(['abastecimento', 'transferencia']);
  });
});

// ─── Abastecimento ─────────────────────────────────────────────────────────

describe('executor abastecimento', () => {
  it('insere em distributions com o id do item como PK e sem campos só do app', async () => {
    await executorAbastecimento.executar(abastecimento(), item('ab-1', 'abastecimento', abastecimento()), ctx);
    expect(mockSupabase.from).toHaveBeenCalledWith('distributions');
    const linha = insert.mock.calls[0][0];
    expect(linha).toMatchObject({
      id: 'ab-1',
      lot_id: 'lote-1',
      amount_delivered_kg: 75,
      delivered_by: 'peao-1',
      cocho_bags_added: 3,
      has_cocho: true,
    });
    expect(linha).not.toHaveProperty('farm_id');
    expect(linha).not.toHaveProperty('pasture_id');
    expect(linha).not.toHaveProperty('pasto_nome');
  });

  it('item antigo sem delivered_by usa quem lançou e, sem isso, a sessão', async () => {
    const p = abastecimento({ delivered_by: null });
    await executorAbastecimento.executar(p, item('ab-1', 'abastecimento', p, { usuarioId: 'quem-lancou' }), ctx);
    expect(insert.mock.calls[0][0].delivered_by).toBe('quem-lancou');
    await executorAbastecimento.executar(p, item('ab-2', 'abastecimento', p), ctx);
    expect(insert.mock.calls[1][0].delivered_by).toBe('test-user-id');
  });

  it('23505 (id já existe) é sucesso: o envio anterior chegou', async () => {
    insert.mockResolvedValue({ error: { code: '23505', message: 'duplicate key value' }, status: 409 });
    await expect(
      executorAbastecimento.executar(abastecimento(), item('ab-1', 'abastecimento', abastecimento()), ctx),
    ).resolves.toBeUndefined();
  });

  it.each([
    ['23503', /não existe mais/],
    ['42501', /Sem permissão/],
    ['23514', /recusou os valores/],
  ])('%s vira ErroPermanente com frase em pt-BR', async (code, frase) => {
    insert.mockResolvedValue({ error: { code, message: 'erro do banco' }, status: 400 });
    const erro = await executorAbastecimento
      .executar(abastecimento(), item('ab-1', 'abastecimento', abastecimento()), ctx)
      .catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.codigo).toBe(code);
    expect(erro.message).toMatch(frase);
  });

  it('sem sessão lança ErroSemSessao (não chega a enviar)', async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    await expect(
      executorAbastecimento.executar(abastecimento(), item('ab-1', 'abastecimento', abastecimento()), ctx),
    ).rejects.toBeInstanceOf(ErroSemSessao);
    expect(insert).not.toHaveBeenCalled();
  });

  it('JWT expirado (PGRST301) lança ErroSemSessao', async () => {
    insert.mockResolvedValue({ error: { code: 'PGRST301', message: 'JWT expired' }, status: 401 });
    await expect(
      executorAbastecimento.executar(abastecimento(), item('ab-1', 'abastecimento', abastecimento()), ctx),
    ).rejects.toBeInstanceOf(ErroSemSessao);
  });

  it('erro de rede e 5xx voltam crus (com code/status) para o núcleo classificar', async () => {
    insert.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const rede = await executorAbastecimento
      .executar(abastecimento(), item('ab-1', 'abastecimento', abastecimento()), ctx)
      .catch((e) => e);
    expect(rede).toBeInstanceOf(TypeError);
    expect(rede).not.toBeInstanceOf(ErroPermanente);

    insert.mockResolvedValueOnce({ error: { code: '', message: 'Bad Gateway' }, status: 502 });
    const gw = await executorAbastecimento
      .executar(abastecimento(), item('ab-1', 'abastecimento', abastecimento()), ctx)
      .catch((e) => e);
    expect(gw).not.toBeInstanceOf(ErroPermanente);
    expect(gw.status).toBe(502);
    expect(gw.message).toBe('Bad Gateway');
  });

  it('efeito: pasto abastecido na data LOCAL da entrega', () => {
    const p = abastecimento({ delivery_date: new Date(2026, 10, 17, 23, 30).toISOString() });
    expect(executorAbastecimento.efeitos!(p)).toEqual([
      { tipo: 'pasto_abastecido', pastoId: 'pasto-1', data: '2026-11-17' },
    ]);
    // Item antigo, sem pasto: sem efeito (não inventa).
    expect(executorAbastecimento.efeitos!(abastecimento({ pasture_id: undefined }))).toEqual([]);
  });

  it('usa o lote (dependência automática se ele foi criado offline) e descreve o lançamento', () => {
    expect(executorAbastecimento.entidadesUsadas!(abastecimento())).toEqual(['lote-1']);
    expect(executorAbastecimento.descrever(abastecimento())).toMatch(/^3 sacos · 75 kg · Pasto 1/);
  });

  it('validarCorrecao segue as regras do lançamento', () => {
    expect(validarAbastecimento(abastecimento())).toBeNull();
    expect(validarAbastecimento(abastecimento({ amount_delivered_kg: 0 }))).toMatch(/positiva/);
    expect(validarAbastecimento(abastecimento({ amount_delivered_kg: 60000 }))).toMatch(/50\.000/);
    expect(validarAbastecimento(abastecimento({ cocho_bags_added: -1 }))).toMatch(/negativa/);
    expect(
      validarAbastecimento(abastecimento({ has_reservoir: true, reservoir_bags_before: null, reservoir_bags_added: 2 })),
    ).toMatch(/reservatório/);
  });
});

// ─── Transferência ─────────────────────────────────────────────────────────

describe('executor transferencia', () => {
  function executar(t = transferencia(), id = 'tr-1') {
    return executorTransferencia.executar(t, item(id, 'transferencia', t), ctx);
  }

  it('chama executar_transferencia com p_transferencia_id = id do item', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'TRANSFERENCIA_CONCLUIDA' }, error: null });
    // Mesmo que o payload traga outro id, vale o do item (chave de idempotência).
    await executar(transferencia({ id: 'outro' }), 'tr-1');
    expect(mockSupabase.rpc).toHaveBeenCalledWith(
      'executar_transferencia',
      expect.objectContaining({
        p_transferencia_id: 'tr-1',
        p_lote_origem_id: 'lote-a',
        p_usuario_id: 'test-user-id',
        p_destinos: [
          { pasture_destino_id: 'pasto-b', pasture_destino_nome: 'Pasto B', quantidade: 6 },
          { pasture_destino_id: 'pasto-c', pasture_destino_nome: 'Pasto C', quantidade: 4, nome_lote: 'Novo' },
        ],
      }),
    );
    expect(resultadoDaTransferencia('tr-1')).toBe('concluida');
  });

  it('aguardando aprovação é sucesso e fica registrado como tal', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'TRANSFERENCIA_AGUARDANDO_APROVACAO', status: 'aguardando_aprovacao' },
      error: null,
    });
    await expect(executar(transferencia(), 'tr-aprov')).resolves.toBeUndefined();
    expect(resultadoDaTransferencia('tr-aprov')).toBe('aguardando_aprovacao');
  });

  it.each([
    ['success true', { success: true, code: 'TRANSFERENCIA_JA_PROCESSADA', ja_processada: true }],
    ['servidor antigo, success false', { success: false, code: 'TRANSFERENCIA_JA_PROCESSADA', message: 'Já processada' }],
  ])('TRANSFERENCIA_JA_PROCESSADA (%s) é sucesso', async (_n, data) => {
    mockSupabase.rpc.mockResolvedValue({ data, error: null });
    await expect(executar()).resolves.toBeUndefined();
  });

  it.each(['QUANTIDADE_INSUFICIENTE', 'LOTE_ORIGEM_INVALIDO', 'PERMISSAO_NEGADA', 'DESTINO_IGUAL_ORIGEM', 'NAO_ENCONTRADO', 'SEM_APROVADOR'])(
    '%s vira ErroPermanente com a mensagem do servidor',
    async (code) => {
      mockSupabase.rpc.mockResolvedValue({ data: { success: false, code, message: `Mensagem (${code})` }, error: null });
      const erro = await executar().catch((e) => e);
      expect(erro).toBeInstanceOf(ErroPermanente);
      expect(erro.codigo).toBe(code);
      expect(erro.message).toBe(`Mensagem (${code})`);
    },
  );

  it('sem message do servidor usa a mensagem padrão em pt-BR', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code: 'QUANTIDADE_INSUFICIENTE' }, error: null });
    const erro = await executar().catch((e) => e);
    expect(erro.message).toMatch(/não tem mais animais suficientes/);
  });

  it('NAO_AUTENTICADO vira ErroSemSessao', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code: 'NAO_AUTENTICADO', message: 'Faça login' }, error: null });
    await expect(executar()).rejects.toBeInstanceOf(ErroSemSessao);
  });

  it('sem sessão no aparelho lança ErroSemSessao antes de chamar a RPC', async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    await expect(executar()).rejects.toBeInstanceOf(ErroSemSessao);
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('CONFLITO_TENTE_NOVAMENTE vira ErroTemporario', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'CONFLITO_TENTE_NOVAMENTE', message: 'Tente de novo' },
      error: null,
    });
    const erro = await executar().catch((e) => e);
    expect(erro).toBeInstanceOf(ErroTemporario);
    expect(erro.codigo).toBe('CONFLITO_TENTE_NOVAMENTE');
  });

  it('resposta sem código e sem sucesso vira ErroTemporario', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: { success: false, message: 'Pasto bloqueado' }, error: null });
    await expect(executar()).rejects.toBeInstanceOf(ErroTemporario);
    mockSupabase.rpc.mockResolvedValue({ data: null, error: null });
    await expect(executar()).rejects.toBeInstanceOf(ErroTemporario);
  });

  it('erro de rede volta cru (o núcleo classifica como sem-rede)', async () => {
    mockSupabase.rpc.mockRejectedValue(new TypeError('Failed to fetch'));
    const erro = await executar().catch((e) => e);
    expect(erro).toBeInstanceOf(TypeError);
    expect(erro).not.toBeInstanceOf(ErroPermanente);
  });

  it('502 do gateway volta com status (temporário para o núcleo), nunca permanente', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: null, error: { message: '<html>Bad Gateway</html>', code: '' }, status: 502 });
    const erro = await executar().catch((e) => e);
    expect(erro).not.toBeInstanceOf(ErroPermanente);
    expect(erro.status).toBe(502);
  });

  it('42501 (sem permissão na função) vira ErroPermanente', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: null,
      error: { message: 'permission denied for function executar_transferencia', code: '42501' },
      status: 403,
    });
    await expect(executar()).rejects.toBeInstanceOf(ErroPermanente);
  });

  it('efeitos: −n no lote de origem e +n em cada destino com lote conhecido', () => {
    expect(executorTransferencia.efeitos!(transferencia())).toEqual([
      { tipo: 'animais_lote', loteId: 'lote-a', delta: -10 },
      { tipo: 'animais_lote', loteId: 'lote-b', delta: 6 },
    ]);
    // Transferência para outro retiro (sem destinos ainda): só a origem.
    expect(
      executorTransferencia.efeitos!(transferencia({ destinos: [], retiro_destino_id: 'r2' })),
    ).toEqual([{ tipo: 'animais_lote', loteId: 'lote-a', delta: -10 }]);
    // Registro antigo sem lote de origem: sem efeito.
    expect(executorTransferencia.efeitos!(transferencia({ lote_origem_id: null, destinos: [] }))).toEqual([]);
  });

  it('usa o lote de origem (dependência automática) e descreve o lançamento', () => {
    expect(executorTransferencia.entidadesUsadas!(transferencia())).toEqual(['lote-a']);
    expect(executorTransferencia.entidadesUsadas!(transferencia({ lote_origem_id: null }))).toEqual([]);
    expect(executorTransferencia.descrever(transferencia())).toBe('10 animais · Pasto A → Pasto B, Pasto C');
  });

  it('validarCorrecao confere total, destinos e inteiros', () => {
    expect(validarTransferencia(transferencia())).toBeNull();
    expect(validarTransferencia(transferencia({ quantidade_total: 0 }))).toMatch(/maior que zero/);
    expect(validarTransferencia(transferencia({ quantidade_total: 12 }))).toMatch(/soma/);
    expect(validarTransferencia(transferencia({ destinos: [], retiro_destino_id: 'r2' }))).toBeNull();
    expect(validarTransferencia(transferencia({ destinos: [] }))).toMatch(/destino/);
  });
});
