/**
 * Issue #44: a edição do lote e o ajuste de quantidade são DOIS itens da outbox
 * (`lote_editar` e `lote_ajustar_quantidade`, o ajuste dependendo da edição),
 * cada um com efeito otimista e estado próprios. Itens `lote_editar` antigos,
 * com `ajuste_quantidade` no payload, continuam executando.
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { resetIdbStore, mockSupabase } from '../setup';
import { executoresRebanho } from '@/lib/outbox/executores/rebanho';
import { classificarErroOutbox, erroSemExecutor } from '@/lib/outbox/classificacao';
import { ErroPermanente } from '@/lib/outbox/erros';
import { criarBancoLocalFalso } from '@/lib/outbox/otimista';
import type { Executor, ItemOutbox } from '@/lib/outbox/tipos';
import { montarOutboxDeTeste } from './outboxDeTeste';

function executor(tipo: string): Executor {
  const e = executoresRebanho.find((x) => x.tipo === tipo);
  if (!e) throw new Error(`sem executor ${tipo}`);
  return e;
}

function item<P>(tipo: string, payload: P): ItemOutbox<P> {
  return { id: 'item-1', seq: 1, tipo, payload, estado: 'enviando', tentativas: 0, proximaTentativa: 0, criadoEm: 0 };
}

const CTX = { tentativa: 1 };

/** Leitura da contagem atual: from('lots').select('animal_count').eq('id', x).maybeSingle() (PR #58). */
function leituraDeContagem(contagemAtual: number | null = 10) {
  const maybeSingle = vi.fn().mockResolvedValue({
    data: contagemAtual === null ? null : { animal_count: contagemAtual },
    error: null,
  });
  return { select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle })) })), maybeSingle };
}

function mockUpdate(contagemAtual: number | null = 10) {
  const select = vi.fn().mockResolvedValue({ data: [{ id: 'lote-1' }], error: null });
  const eq = vi.fn(() => ({ select }));
  const update = vi.fn(() => ({ eq }));
  mockSupabase.from.mockReturnValue({ update, select: leituraDeContagem(contagemAtual).select });
  return { update };
}

const ARQUIVADO = { success: false, code: 'LOTE_ARQUIVADO', message: 'Lote arquivado não pode ter a quantidade ajustada.' };

describe('executor lote_ajustar_quantidade', () => {
  const payload = { lote_id: 'lote-1', farm_id: 'f1', nova_quantidade: 12, motivo: ' contagem ', nome: 'Recria', apos_edicao: true };

  beforeEach(() => {
    resetIdbStore();
    vi.clearAllMocks();
    mockSupabase.from.mockReturnValue({ select: leituraDeContagem(10).select });
  });

  it('está registrado e chama só a RPC com o saldo absoluto (sem update)', async () => {
    const { update } = mockUpdate();
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'QUANTIDADE_AJUSTADA', message: 'ok' }, error: null });
    await executor('lote_ajustar_quantidade').executar(payload, item('lote_ajustar_quantidade', payload), CTX);
    expect(update).not.toHaveBeenCalled();
    expect(mockSupabase.rpc).toHaveBeenCalledWith('ajustar_quantidade_lote', {
      p_lot_id: 'lote-1',
      p_nova_quantidade: 12,
      p_motivo: 'contagem',
      p_idempotency_key: 'item-1',
    });
  });

  it('efeito otimista próprio: só a quantidade', () => {
    expect(executor('lote_ajustar_quantidade').efeitos?.(payload)).toEqual([
      { tipo: 'lote_alterado', loteId: 'lote-1', campos: { animal_count: 12 } },
    ]);
  });

  it('recusa definitiva diz que a edição já foi aplicada', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: ARQUIVADO, error: null });
    const p = executor('lote_ajustar_quantidade').executar(payload, item('lote_ajustar_quantidade', payload), CTX);
    await expect(p).rejects.toBeInstanceOf(ErroPermanente);
    await expect(p).rejects.toThrow(/edição do lote já foi aplicada/i);
  });

  it('recusa id local (lote provisório de nascimento) sem chamar a RPC', async () => {
    const local = { ...payload, lote_id: 'nascimento-abc' };
    const erro = await executor('lote_ajustar_quantidade')
      .executar(local, item('lote_ajustar_quantidade', local), CTX)
      .catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.codigo).toBe('ID_LOCAL_INVALIDO');
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('erro cru do PostgREST (400) leva o status e diz que só o ajuste falhou', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: null,
      error: Object.assign(new Error('invalid input syntax'), { code: 'XX000', details: '', hint: '' }),
      status: 400,
    });
    const erro = await executor('lote_ajustar_quantidade')
      .executar(payload, item('lote_ajustar_quantidade', payload), CTX)
      .catch((e) => e);
    expect(classificarErroOutbox(erro)).toBe('permanente');
    expect(erro.message).toMatch(/edição do lote já foi aplicada/i);
  });

  it('base: vai à RPC (conferida no servidor, 0047) já descontando falhos anteriores', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'QUANTIDADE_AJUSTADA', message: 'ok' }, error: null });
    // base lida na tela = 9 (já contava uma morte de 1 cabeça que falhou de vez: delta -1) → servidor esperado = 10
    const comBase = { ...payload, quantidade_base: 9 };
    const ctx = { tentativa: 1, efeitosDeFalhosAnteriores: async () => [{ tipo: 'animais_lote' as const, loteId: 'lote-1', delta: -1 }] };
    await executor('lote_ajustar_quantidade').executar(comBase, item('lote_ajustar_quantidade', comBase), ctx);
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);
    expect(mockSupabase.rpc.mock.calls[0][1]).toMatchObject({ p_quantidade_base: 10, p_idempotency_key: 'item-1' });
  });

  it('CONFLITO_QUANTIDADE do servidor é permanente (e vale a mensagem do banco)', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'CONFLITO_QUANTIDADE', message: 'O lote mudou desde que você abriu o formulário; revise a contagem.' },
      error: null,
    });
    const comBase = { ...payload, quantidade_base: 10 };
    const erro = await executor('lote_ajustar_quantidade')
      .executar(comBase, item('lote_ajustar_quantidade', comBase), CTX)
      .catch((e) => e);
    expect(erro).toBeInstanceOf(ErroPermanente);
    expect(erro.codigo).toBe('CONFLITO_QUANTIDADE');
  });

  it('reenvio de ajuste já aplicado (IDEMPOTENT): sucesso, sem alterar nada', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'IDEMPOTENT', message: 'ja' }, error: null });
    const comBase = { ...payload, quantidade_base: 10 };
    await executor('lote_ajustar_quantidade').executar(comBase, item('lote_ajustar_quantidade', comBase), CTX);
  });

  it('erro temporário (503) não vira permanente nem some a mensagem', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: null, error: Object.assign(new Error('x'), { code: 'XX000' }), status: 503 });
    const erro = await executor('lote_ajustar_quantidade')
      .executar(payload, item('lote_ajustar_quantidade', payload), CTX)
      .catch((e) => e);
    expect(classificarErroOutbox(erro)).toBe('temporario');
  });

  it('descreve o ajuste e exige motivo/inteiro na correção', () => {
    const e = executor('lote_ajustar_quantidade');
    expect(e.descrever(payload)).toContain('12');
    expect(e.validarCorrecao?.({ ...payload, motivo: ' ' })).toMatch(/motivo/i);
    expect(e.validarCorrecao?.({ ...payload, nova_quantidade: 1.5 })).toMatch(/inteiro/i);
    expect(e.validarCorrecao?.(payload)).toBeNull();
  });
});

describe('lote_editar legado (com ajuste_quantidade no payload)', () => {
  const legado = {
    lote_id: 'lote-1',
    campos: { name: 'Novo' },
    ajuste_quantidade: { nova_quantidade: 7, motivo: 'contagem' },
  };

  beforeEach(() => {
    resetIdbStore();
    vi.clearAllMocks();
  });

  it('continua executando update + RPC e declara o efeito com a quantidade', async () => {
    const { update } = mockUpdate();
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'QUANTIDADE_AJUSTADA', message: 'ok' }, error: null });
    await executor('lote_editar').executar(legado, item('lote_editar', legado), CTX);
    expect(update).toHaveBeenCalledWith({ name: 'Novo' });
    expect(mockSupabase.rpc).toHaveBeenCalledWith('ajustar_quantidade_lote', expect.objectContaining({ p_nova_quantidade: 7 }));
    expect(executor('lote_editar').efeitos?.(legado)).toEqual([
      { tipo: 'lote_alterado', loteId: 'lote-1', campos: { name: 'Novo', animal_count: 7 } },
    ]);
  });
});

describe('dois itens na outbox real', () => {
  beforeEach(() => {
    resetIdbStore();
    vi.clearAllMocks();
  });

  async function enfileirarPar(banco?: ReturnType<typeof criarBancoLocalFalso>) {
    const m = montarOutboxDeTeste(banco ? { bancoLocal: banco } : {});
    m.ambiente.internet = false;
    const editar = await m.outbox.enfileirar('lote_editar', { lote_id: 'lote-1', campos: { name: 'Novo' }, nome: 'Recria' });
    const ajustar = await m.outbox.enfileirar(
      'lote_ajustar_quantidade',
      { lote_id: 'lote-1', nova_quantidade: 12, motivo: 'contagem', nome: 'Novo', apos_edicao: true },
      { dependeDe: [editar.id] },
    );
    return { ...m, editar, ajustar };
  }

  it('o ajuste depende da edição', async () => {
    const { outbox, editar, ajustar } = await enfileirarPar();
    expect(ajustar.dependeDe).toContain(editar.id);
    expect((await outbox.listarPendencias()).map((i) => i.tipo)).toEqual(['lote_editar', 'lote_ajustar_quantidade']);
  });

  it('ajuste recusado (LOTE_ARQUIVADO): a edição conclui, o ajuste fica "Com problema" sozinho', async () => {
    const { outbox, ambiente, editar, ajustar } = await enfileirarPar();
    const { update } = mockUpdate();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u' } } } });
    mockSupabase.rpc.mockResolvedValue({ data: ARQUIVADO, error: null });
    ambiente.internet = true;
    await outbox.processarAgora();

    expect(update).toHaveBeenCalledTimes(1);
    const restantes = await outbox.listarPendencias();
    expect(restantes.map((i) => i.id)).toEqual([ajustar.id]);
    expect(restantes[0].estado).toBe('falhou');
    expect(restantes[0].erro?.mensagem).toMatch(/edição do lote já foi aplicada/i);
    expect(restantes.find((i) => i.id === editar.id)).toBeUndefined();
  });

  it('descartar o ajuste não desfaz o efeito da edição já aplicada/pendente', async () => {
    const banco = criarBancoLocalFalso({ lots: [{ id: 'lote-1', name: 'Recria', animal_count: 10 }] });
    const { outbox, editar, ajustar } = await enfileirarPar(banco);
    expect(banco.linha('lots', 'lote-1')).toMatchObject({ name: 'Novo', animal_count: 12 });

    await outbox.descartar(ajustar.id);
    expect(banco.linha('lots', 'lote-1')).toMatchObject({ name: 'Novo', animal_count: 10 });
    expect(banco.linha('lots', 'lote-1')?._pendentes).toEqual([editar.id]);
    expect((await outbox.listarPendencias()).map((i) => i.id)).toEqual([editar.id]);
  });

  it('itens legados com ajuste_quantidade ainda executam pela outbox', async () => {
    const { outbox, ambiente } = montarOutboxDeTeste();
    ambiente.internet = false;
    await outbox.enfileirar('lote_editar', {
      lote_id: 'lote-1', campos: { name: 'Novo' }, ajuste_quantidade: { nova_quantidade: 7, motivo: 'm' },
    });
    const { update } = mockUpdate();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u' } } } });
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'OK', message: 'ok' }, error: null });
    ambiente.internet = true;
    await outbox.processarAgora();
    expect(update).toHaveBeenCalledTimes(1);
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);
    expect(await outbox.listarPendencias()).toEqual([]);
  });
});

describe('item de tipo novo em aba antiga (sem executor)', () => {
  it('erroSemExecutor é permanente, recuperável e orienta atualizar o aplicativo', () => {
    const erro = erroSemExecutor('lote_ajustar_quantidade', 0);
    expect(erro.classe).toBe('permanente');
    expect(erro.codigo).toBe('TIPO_SEM_EXECUTOR');
    expect(erro.mensagem).toMatch(/atualize o aplicativo/i);
    expect(erro.mensagem).toMatch(/tentar de novo/i);
  });
});
