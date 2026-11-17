/**
 * Transferências: contrato novo de `executar_transferencia` (docs/correcoes-revisao-geral/CONTRATO.md, seção 3).
 * - envio de p_lote_origem_id e nome_lote (online e fila offline);
 * - resultado "aguardando aprovação" não aparece como concluído;
 * - criação SEMPRE pela outbox (id da transferência = id do item = p_transferencia_id);
 * - fila offline antiga (TransferSync, só para itens ainda não migrados) trata
 *   TRANSFERENCIA_JA_PROCESSADA como sucesso e códigos de regra de negócio como não-retryáveis;
 * - aprovação com QUANTIDADE_INSUFICIENTE; histórico com nome dos lotes.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { resetIdbStore, mockSupabase } from './setup';

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  }),
}));

vi.mock('@/utils/offline', () => ({
  checkConnectivity: vi.fn(),
  onConnectivityChanged: vi.fn(() => () => {}),
}));

// Outbox em memória rodando os executores reais (ver outbox/outboxFalsaCampoETransferencia.ts).
vi.mock('@/lib/outbox', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/outbox')>();
  const { outboxFalsa } = await import('./outbox/outboxFalsaCampoETransferencia');
  return { ...original, ...outboxFalsa.api };
});

import { toast } from 'sonner';
import { checkConnectivity } from '@/utils/offline';
import {
  montarDestinosPayload,
  montarParametrosExecucao,
  nomeDoLoteDoPasto,
  statusDoResultado,
} from '@/features/transfers/lib/executarTransferenciaRpc';
import { TransferService } from '@/services/transferService';
import { transferSync } from '@/services/TransferSync';
import { outboxFalsa } from './outbox/outboxFalsaCampoETransferencia';
import { ErroOutboxCheia, ErroSemEspaco } from '@/lib/outbox/erros';
import { wizardReducer, initialWizardState } from '@/hooks/useTransferWizard';
import TransferResult from '@/features/transfers/components/TransferResult';
import { TransferCard } from '@/features/transfer-history/components/TransferCard';
import type { SyncQueueItem, Transferencia, TransferenciaDestino } from '@/types';

const mockedCheckConnectivity = vi.mocked(checkConnectivity);

function criarTransferencia(overrides: Partial<Transferencia> = {}): Transferencia {
  return {
    id: 'tr-1',
    pasture_origem_id: 'pasto-a',
    pasture_origem_nome: 'Pasto A',
    retiro_origem_nome: 'Retiro 1',
    farm_id: 'farm-1',
    tipo: 'total',
    quantidade_total: 40,
    destinos: [
      {
        pasture_destino_id: 'pasto-b',
        pasture_destino_nome: 'Pasto B',
        quantidade: 40,
        pasto_vazio: true,
        nome_lote: 'Recria A',
      },
    ],
    usuario_id: 'user-1',
    usuario_nome: 'Fulano',
    lote_origem_id: 'lote-1',
    lote_origem_nome: 'Recria A',
    status: 'pendente',
    created_at: '2026-11-17T10:00:00.000Z',
    ...overrides,
  };
}

/**
 * Item da fila com id PRÓPRIO (diferente do id da transferência), como em
 * `TransferService.salvarOffline`. Assim um teste pega se o código trocar os dois.
 */
function criarItemFila(overrides: Partial<Transferencia> = {}): SyncQueueItem {
  const payload = criarTransferencia(overrides);
  return {
    id: `fila-${payload.id}`,
    tipo: 'transferencia',
    payload,
    tentativas: 0,
    max_tentativas: 5,
    created_at: payload.created_at,
    updated_at: payload.created_at,
  };
}

beforeEach(() => {
  resetIdbStore();
  outboxFalsa.resetar();
  mockedCheckConnectivity.mockReset();
});

// ─── Montagem dos parâmetros ────────────────────────────────────────────────

describe('montarParametrosExecucao', () => {
  it('envia p_lote_origem_id e o nome_lote do destino vazio', () => {
    const params = montarParametrosExecucao(criarTransferencia(), 'auth-user');
    expect(params.p_lote_origem_id).toBe('lote-1');
    expect(params.p_usuario_id).toBe('auth-user');
    expect(params.p_destinos).toEqual([
      {
        pasture_destino_id: 'pasto-b',
        pasture_destino_nome: 'Pasto B',
        quantidade: 40,
        nome_lote: 'Recria A',
      },
    ]);
  });

  it('manda p_lote_origem_id nulo quando não há lote (registros antigos da fila)', () => {
    const params = montarParametrosExecucao(
      criarTransferencia({ lote_origem_id: undefined }),
      'auth-user'
    );
    expect(params.p_lote_origem_id).toBeNull();
  });

  it('não manda campos só do app, nem nome_lote para destino ocupado ou em branco', () => {
    const destinos: TransferenciaDestino[] = [
      {
        pasture_destino_id: 'b',
        pasture_destino_nome: 'B',
        quantidade: 10,
        pasto_vazio: false,
        nome_lote: 'Não deve ir',
        lote_atual_nome: 'Engorda',
      },
      { pasture_destino_id: 'c', pasture_destino_nome: 'C', quantidade: 5, pasto_vazio: true, nome_lote: '   ' },
      { pasture_destino_id: 'd', pasture_destino_nome: 'D', quantidade: 5, pasto_vazio: true, nome_lote: '  Lote D  ' },
    ];
    expect(montarDestinosPayload(destinos)).toEqual([
      { pasture_destino_id: 'b', pasture_destino_nome: 'B', quantidade: 10 },
      { pasture_destino_id: 'c', pasture_destino_nome: 'C', quantidade: 5 },
      { pasture_destino_id: 'd', pasture_destino_nome: 'D', quantidade: 5, nome_lote: 'Lote D' },
    ]);
  });

  it('usa lote_nome e cai para lote_tipo_animal em cache antigo', () => {
    expect(nomeDoLoteDoPasto({ lote_nome: 'Recria A', lote_tipo_animal: 'novilha' })).toBe('Recria A');
    expect(nomeDoLoteDoPasto({ lote_tipo_animal: 'novilha' })).toBe('novilha');
    expect(nomeDoLoteDoPasto({})).toBe('');
  });

  it('identifica o status aguardando aprovação pelo code ou pelo status', () => {
    expect(statusDoResultado({ success: true, code: 'TRANSFERENCIA_AGUARDANDO_APROVACAO' })).toBe(
      'aguardando_aprovacao'
    );
    expect(statusDoResultado({ success: true, status: 'aguardando_aprovacao' })).toBe(
      'aguardando_aprovacao'
    );
    expect(statusDoResultado({ success: true, code: 'TRANSFERENCIA_CONCLUIDA' })).toBe('concluida');
  });
});

// ─── Envio online ───────────────────────────────────────────────────────────

describe('TransferService.criarTransferencia (pela outbox)', () => {
  const params = {
    pastureOrigemId: 'pasto-a',
    pastureOrigemNome: 'Pasto A',
    tipo: 'total' as const,
    quantidadeTotal: 40,
    destinos: criarTransferencia().destinos,
    usuarioId: 'user-1',
    usuarioNome: 'Fulano',
    farmId: 'farm-1',
    loteOrigemId: 'lote-1',
    loteOrigemNome: 'Recria A',
  };

  it('online: grava na outbox e envia na hora, com p_lote_origem_id e nome_lote', async () => {
    mockedCheckConnectivity.mockResolvedValue(true);
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'TRANSFERENCIA_CONCLUIDA', status: 'concluida' },
      error: null,
    });

    const res = await TransferService.criarTransferencia(params);

    expect(mockSupabase.rpc).toHaveBeenCalledWith(
      'executar_transferencia',
      expect.objectContaining({
        p_transferencia_id: res.transferencia?.id,
        p_lote_origem_id: 'lote-1',
        p_destinos: [expect.objectContaining({ nome_lote: 'Recria A' })],
      })
    );
    expect(res.success).toBe(true);
    expect(res.offline).toBeUndefined();
    expect(res.status).toBe('concluida');
    expect(res.transferencia?.status).toBe('concluida');
    expect(res.transferencia?.lote_origem_nome).toBe('Recria A');
    expect(outboxFalsa.lista()).toHaveLength(0);
  });

  it('offline: só grava (id do item = id da transferência) e não chama a RPC', async () => {
    mockedCheckConnectivity.mockResolvedValue(false);

    const res = await TransferService.criarTransferencia(params);

    expect(res).toMatchObject({ success: true, offline: true });
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
    const [item] = outboxFalsa.lista();
    expect(item.tipo).toBe('transferencia');
    expect(item.id).toBe(res.transferencia?.id);
    expect(item.usuarioId).toBe('user-1');
    expect(item.farmId).toBe('farm-1');
    expect(item.usa).toEqual(['lote-1']);
  });

  it('não marca como concluída quando a RPC devolve TRANSFERENCIA_AGUARDANDO_APROVACAO', async () => {
    mockedCheckConnectivity.mockResolvedValue(true);
    mockSupabase.rpc.mockResolvedValue({
      data: {
        success: true,
        code: 'TRANSFERENCIA_AGUARDANDO_APROVACAO',
        status: 'aguardando_aprovacao',
        message: 'Aguardando aprovação',
      },
      error: null,
    });

    const res = await TransferService.criarTransferencia({
      ...params,
      destinos: [],
      retiroDestinoId: 'retiro-2',
      retiroDestinoNome: 'Retiro 2',
    });

    expect(res.success).toBe(true);
    expect(res.status).toBe('aguardando_aprovacao');
    expect(res.transferencia?.status).toBe('aguardando_aprovacao');
  });

  it('recusa de regra de negócio: devolve code e mensagem e tira da outbox (o usuário já viu)', async () => {
    mockedCheckConnectivity.mockResolvedValue(true);
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'QUANTIDADE_INSUFICIENTE', message: 'Só há 10 animais.' },
      error: null,
    });

    const res = await TransferService.criarTransferencia(params);
    expect(res.success).toBe(false);
    expect(res.code).toBe('QUANTIDADE_INSUFICIENTE');
    expect(res.error).toBe('Só há 10 animais.');
    expect(outboxFalsa.lista()).toHaveLength(0);
  });

  it('conexão cai durante o envio: fica na outbox e o reenvio usa o MESMO p_transferencia_id', async () => {
    mockedCheckConnectivity.mockResolvedValue(true);
    mockSupabase.rpc.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    const res = await TransferService.criarTransferencia(params);
    expect(res.success).toBe(true);
    expect(res.offline).toBe(true);
    expect(res.incerto).toBe(true);

    const idOnline = mockSupabase.rpc.mock.calls[0][1].p_transferencia_id;
    expect(typeof idOnline).toBe('string');

    const fila = outboxFalsa.lista();
    expect(fila).toHaveLength(1);
    expect(fila[0].id).toBe(idOnline);
    expect((fila[0].payload as Transferencia).lote_origem_id).toBe('lote-1');

    // O servidor tinha aplicado: o reenvio volta JA_PROCESSADA e sai da outbox
    mockSupabase.rpc.mockResolvedValueOnce({
      data: { success: true, code: 'TRANSFERENCIA_JA_PROCESSADA', ja_processada: true },
      error: null,
    });
    const envio = await TransferService.sincronizarPendentes();
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(2);
    expect(mockSupabase.rpc.mock.calls[1][1].p_transferencia_id).toBe(idOnline);
    expect(envio.sucesso).toBe(1);
    expect(outboxFalsa.lista()).toHaveLength(0);
  });

  it.each([
    ['502', { data: null, error: { message: '<html>Bad Gateway</html>', code: '' }, status: 502 }],
    ['503', { data: null, error: { message: 'Service Unavailable', code: '' }, status: 503 }],
    ['504', { data: null, error: { message: 'Gateway Timeout', code: '' }, status: 504 }],
    ['statement_timeout', { data: null, error: { message: 'canceling statement due to statement timeout', code: '57014' }, status: 500 }],
    ['fetch sem resposta', { data: null, error: { message: 'TypeError: Load failed', code: '' }, status: 0 }],
    ['CONFLITO_TENTE_NOVAMENTE', { data: { success: false, code: 'CONFLITO_TENTE_NOVAMENTE', message: 'Tente de novo' }, error: null }],
  ])('resultado incerto (%s): continua na outbox com o mesmo id em vez de mostrar erro', async (_nome, resposta) => {
    mockedCheckConnectivity.mockResolvedValue(true);
    mockSupabase.rpc.mockResolvedValueOnce(resposta);

    const res = await TransferService.criarTransferencia(params);
    expect(res.success).toBe(true);
    expect(res.offline).toBe(true);

    const idOnline = mockSupabase.rpc.mock.calls[0][1].p_transferencia_id;
    const fila = outboxFalsa.lista();
    expect(fila).toHaveLength(1);
    expect(fila[0].id).toBe(idOnline);
    expect(fila[0].estado).toBe('pendente');
  });

  it('erro definitivo do banco (42501) volta como erro e não fica na outbox', async () => {
    mockedCheckConnectivity.mockResolvedValue(true);
    mockSupabase.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'permission denied for function executar_transferencia', code: '42501' },
      status: 403,
    });

    const res = await TransferService.criarTransferencia(params);
    expect(res.success).toBe(false);
    expect(res.offline).toBeUndefined();
    expect(res.code).toBe('42501');
    expect(res.error).toMatch(/Sem permissão/);
    expect(outboxFalsa.lista()).toHaveLength(0);
  });

  it('TRANSFERENCIA_JA_PROCESSADA com status aguardando_aprovacao não aparece como concluída', async () => {
    mockedCheckConnectivity.mockResolvedValue(true);
    mockSupabase.rpc.mockResolvedValueOnce({
      data: {
        success: true,
        code: 'TRANSFERENCIA_JA_PROCESSADA',
        ja_processada: true,
        status: 'aguardando_aprovacao',
      },
      error: null,
    });

    const res = await TransferService.criarTransferencia(params);
    expect(res.success).toBe(true);
    expect(res.status).toBe('aguardando_aprovacao');
    expect(res.transferencia?.status).toBe('aguardando_aprovacao');
  });

  it('sem sessão (NAO_AUTENTICADO): fica guardada para subir depois do login', async () => {
    mockedCheckConnectivity.mockResolvedValue(true);
    mockSupabase.rpc.mockResolvedValueOnce({
      data: { success: false, code: 'NAO_AUTENTICADO', message: 'Faça login' },
      error: null,
    });

    const res = await TransferService.criarTransferencia(params);
    expect(res).toMatchObject({ success: true, offline: true });
    expect(outboxFalsa.lista()[0].erro?.classe).toBe('sem-sessao');
  });

  it.each([
    ['outbox cheia', new ErroOutboxCheia(5000)],
    ['sem espaço', new ErroSemEspaco()],
  ])('%s: NÃO salva e devolve a mensagem (nada some sem aviso)', async (_n, erro) => {
    mockedCheckConnectivity.mockResolvedValue(true);
    outboxFalsa.falharAoGravar(erro);

    const res = await TransferService.criarTransferencia(params);
    expect(res).toEqual({ success: false, error: erro.message });
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('getPendingCount conta só as transferências na outbox', async () => {
    mockedCheckConnectivity.mockResolvedValue(false);
    await TransferService.criarTransferencia(params);
    await outboxFalsa.api.enfileirar('abastecimento', {
      lot_id: 'l',
      amount_delivered_kg: 1,
      delivery_date: '2026-11-17T12:00:00Z',
      cocho_quality: 'good',
      cocho_bags_added: 1,
    });
    expect(await TransferService.getPendingCount()).toBe(1);
  });
});

// ─── Fila offline ───────────────────────────────────────────────────────────

describe('TransferSync (fila offline)', () => {
  it('envia p_lote_origem_id e nome_lote no sync', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'TRANSFERENCIA_CONCLUIDA' },
      error: null,
    });
    await transferSync.addTransfer(criarItemFila());
    await transferSync.processQueue();

    expect(mockSupabase.rpc).toHaveBeenCalledWith(
      'executar_transferencia',
      expect.objectContaining({
        p_transferencia_id: 'tr-1',
        p_lote_origem_id: 'lote-1',
        p_usuario_id: 'test-user-id',
        p_destinos: [
          {
            pasture_destino_id: 'pasto-b',
            pasture_destino_nome: 'Pasto B',
            quantidade: 40,
            nome_lote: 'Recria A',
          },
        ],
      })
    );
  });

  it('trata TRANSFERENCIA_JA_PROCESSADA (success true) como sucesso', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'TRANSFERENCIA_JA_PROCESSADA', ja_processada: true },
      error: null,
    });
    await transferSync.addTransfer(criarItemFila());
    const res = await transferSync.processQueue();

    expect(res.synced).toBe(1);
    expect(res.failed).toBe(0);
    expect(await transferSync.getPendingCount()).toBe(0);
    expect(await transferSync.listarFalhas()).toHaveLength(0);
  });

  it('trata TRANSFERENCIA_JA_PROCESSADA vindo com success false (servidor antigo) como sucesso, sem retry', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'TRANSFERENCIA_JA_PROCESSADA', message: 'Já processada' },
      error: null,
    });
    await transferSync.addTransfer(criarItemFila());
    const res = await transferSync.processQueue();

    expect(res.synced).toBe(1);
    expect(await transferSync.getPendingCount()).toBe(0);
  });

  it.each([
    'QUANTIDADE_INSUFICIENTE',
    'LOTE_ORIGEM_INVALIDO',
    'PERMISSAO_NEGADA',
    'DESTINO_IGUAL_ORIGEM',
    'DESTINOS_NAO_FORNECIDOS',
  ])('não faz retry de %s e registra a falha para o usuário', async (code) => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code, message: `Mensagem do servidor (${code})` },
      error: null,
    });
    await transferSync.addTransfer(criarItemFila());
    const res = await transferSync.processQueue();

    // Sai da fila de envio (não fica em backoff), conta como falha definitiva
    // e vai para a fila de falhas do SyncEngine, visível ao usuário
    expect(res.synced).toBe(0);
    expect(res.failed).toBe(1);
    expect(await transferSync.getPendingCount()).toBe(0);

    const falhas = await transferSync.listarFalhas();
    expect(falhas).toHaveLength(1);
    expect(falhas[0]).toMatchObject({
      id: 'fila-tr-1',
      transferencia_id: 'tr-1',
      code,
      message: `Mensagem do servidor (${code})`,
      pasture_origem_nome: 'Pasto A',
      lote_origem_nome: 'Recria A',
      quantidade_total: 40,
      destinos_nomes: 'Pasto B',
    });
    expect(toast.error).toHaveBeenCalledWith(
      'Transferência offline de Pasto A não foi aplicada',
      expect.objectContaining({ description: `Mensagem do servidor (${code})` })
    );
  });

  it('mantém em retry um erro sem código de regra de negócio', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, message: 'Pasto bloqueado' },
      error: null,
    });
    await transferSync.addTransfer(criarItemFila());
    const res = await transferSync.processQueue();

    expect(res.failed).toBe(1);
    const fila = await transferSync.getQueue();
    expect(fila).toHaveLength(1);
    expect(fila[0].syncError).toBe('Pasto bloqueado');
    expect(await transferSync.listarFalhas()).toHaveLength(0);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('usa a mensagem do erro do PostgREST em vez de [object Object]', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: null,
      error: { message: 'Erro interno', code: 'XX000' },
    });
    await transferSync.addTransfer(criarItemFila());
    await transferSync.processQueue();

    const fila = await transferSync.getQueue();
    expect(fila[0].syncError).toBe('Erro interno');
  });

  it.each(['NAO_ENCONTRADO', 'SEM_APROVADOR', 'ERRO'])(
    'trata qualquer recusa com código (%s) como definitiva, sem retry infinito',
    async (code) => {
      mockSupabase.rpc.mockResolvedValue({
        data: { success: false, code, message: `Recusado (${code})` },
        error: null,
      });
      await transferSync.addTransfer(criarItemFila());
      const res = await transferSync.processQueue();

      expect(res.failed).toBe(1);
      expect(await transferSync.getPendingCount()).toBe(0);
      const falhas = await transferSync.listarFalhas();
      expect(falhas[0]).toMatchObject({ code, message: `Recusado (${code})` });

      // Lista de falhas do Modo Campo: só o texto amigável; o código fica em campo separado
      const [falhaGenerica] = await transferSync.getFailedItems();
      expect(falhaGenerica.motivo).toBe(`Recusado (${code})`);
      expect(falhaGenerica.codigo).toBe(`RECUSA:${code}`);
    }
  );

  it('NAO_AUTENTICADO fica na fila (adiado), sem ir para falhas', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'NAO_AUTENTICADO', message: 'Faça login' },
      error: null,
    });
    await transferSync.addTransfer(criarItemFila());
    await transferSync.processQueue();

    expect(await transferSync.getPendingCount()).toBe(1);
    expect(await transferSync.listarFalhas()).toHaveLength(0);
  });

  it('falha gravada por versão antiga ("CODIGO: texto") continua aparecendo sem o código no texto', async () => {
    const { set } = await import('idb-keyval');
    await set('transfer_sync_queue_falhas', [
      {
        item: { ...criarItemFila(), syncError: 'QUANTIDADE_INSUFICIENTE: Sem animais' },
        motivo: 'QUANTIDADE_INSUFICIENTE: Sem animais',
        erroOriginal: 'QUANTIDADE_INSUFICIENTE: Sem animais',
        falhouEm: '2026-11-17T10:00:00.000Z',
      },
    ]);
    const [falha] = await transferSync.listarFalhas();
    expect(falha).toMatchObject({ code: 'QUANTIDADE_INSUFICIENTE', message: 'Sem animais' });
  });

  it('erro do PostgREST com código (ex.: XX000) continua temporário, sem ir para as falhas', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: null,
      error: { message: 'Erro interno', code: 'XX000' },
      status: 500,
    });
    await transferSync.addTransfer(criarItemFila());
    await transferSync.processQueue();

    expect(await transferSync.getPendingCount()).toBe(1);
    expect(await transferSync.listarFalhas()).toHaveLength(0);
  });

  it('permite dispensar a falha registrada', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'QUANTIDADE_INSUFICIENTE', message: 'Sem animais' },
      error: null,
    });
    await transferSync.addTransfer(criarItemFila());
    await transferSync.processQueue();
    expect(await transferSync.listarFalhas()).toHaveLength(1);

    await transferSync.dispensarFalha('fila-tr-1');
    expect(await transferSync.listarFalhas()).toHaveLength(0);
    // A falha fica na fila de falhas genérica do SyncEngine (a mesma do Modo Campo)
    expect(await transferSync.getFailedCount()).toBe(0);
  });
});

// ─── Aprovação ──────────────────────────────────────────────────────────────

describe('TransferService.responderAprovacao', () => {
  it('devolve o code QUANTIDADE_INSUFICIENTE e envia nome_lote na alocação', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'QUANTIDADE_INSUFICIENTE', message: 'Origem sem animais' },
      error: null,
    });

    const res = await TransferService.responderAprovacao('aprov-1', 'aprovada', '', 'user-1', [
      { pasture_destino_id: 'p', pasture_destino_nome: 'P', quantidade: 5, pasto_vazio: true, nome_lote: 'Recria A' },
    ]);

    expect(res).toMatchObject({ success: false, code: 'QUANTIDADE_INSUFICIENTE', message: 'Origem sem animais' });
    expect(mockSupabase.rpc).toHaveBeenCalledWith(
      'responder_aprovacao_transferencia',
      expect.objectContaining({
        p_destinos_alocados: [
          { pasture_destino_id: 'p', pasture_destino_nome: 'P', quantidade: 5, nome_lote: 'Recria A' },
        ],
      })
    );
  });
});

// ─── Wizard ─────────────────────────────────────────────────────────────────

describe('wizardReducer', () => {
  it('guarda o lote de origem e limpa os destinos ao trocar de pasto de origem', () => {
    let state = wizardReducer(initialWizardState, {
      type: 'SET_ORIGIN',
      pastureId: 'pasto-a',
      pastureNome: 'Pasto A',
      retiroNome: 'Retiro 1',
      loteId: 'lote-1',
      loteNome: 'Recria A',
    });
    state = wizardReducer(state, {
      type: 'ADD_DESTINO',
      destino: { pasture_destino_id: 'pasto-b', pasture_destino_nome: 'Pasto B', quantidade: 10 },
    });
    expect(state.loteOrigemId).toBe('lote-1');
    expect(state.loteOrigemNome).toBe('Recria A');
    expect(state.destinos).toHaveLength(1);

    // Mesmo pasto: mantém os destinos
    state = wizardReducer(state, {
      type: 'SET_ORIGIN',
      pastureId: 'pasto-a',
      pastureNome: 'Pasto A',
      retiroNome: 'Retiro 1',
      loteId: 'lote-1',
      loteNome: 'Recria A',
    });
    expect(state.destinos).toHaveLength(1);

    // Outro pasto (que era destino): limpa
    state = wizardReducer(state, {
      type: 'SET_ORIGIN',
      pastureId: 'pasto-b',
      pastureNome: 'Pasto B',
      retiroNome: 'Retiro 1',
      loteId: 'lote-2',
      loteNome: 'Engorda',
    });
    expect(state.destinos).toHaveLength(0);
    expect(state.loteOrigemId).toBe('lote-2');
  });

  it('edita o nome do lote de um destino', () => {
    let state = wizardReducer(initialWizardState, {
      type: 'ADD_DESTINO',
      destino: {
        pasture_destino_id: 'pasto-b',
        pasture_destino_nome: 'Pasto B',
        quantidade: 10,
        pasto_vazio: true,
        nome_lote: 'Recria A',
      },
    });
    state = wizardReducer(state, {
      type: 'UPDATE_DESTINO_NOME_LOTE',
      pastureDestinoId: 'pasto-b',
      nomeLote: 'Recria B',
    });
    expect(state.destinos[0].nome_lote).toBe('Recria B');
  });
});

// ─── Telas ──────────────────────────────────────────────────────────────────

describe('TransferResult', () => {
  const noop = () => {};

  it('mostra "Aguardando aprovação" e avisa que os animais não foram movidos', () => {
    render(
      <TransferResult
        status="aguardando_aprovacao"
        retiroDestinoNome="Retiro 2"
        onNewTransfer={noop}
        onBackToPastures={noop}
      />
    );
    expect(screen.getByRole('heading', { name: 'Aguardando aprovação' })).toBeInTheDocument();
    expect(screen.getByText(/ainda não foram movidos/)).toBeInTheDocument();
    expect(screen.getByText(/Retiro 2/)).toBeInTheDocument();
    expect(screen.queryByText(/Concluída/)).not.toBeInTheDocument();
  });

  it('mostra "Transferência Concluída!" só quando concluída', () => {
    render(<TransferResult status="concluida" onNewTransfer={noop} onBackToPastures={noop} />);
    expect(screen.getByRole('heading', { name: 'Transferência Concluída!' })).toBeInTheDocument();
  });
});

describe('TransferCard (histórico)', () => {
  const base = {
    onExpand: () => {},
    onDelete: () => {},
    onUndo: () => {},
    isDeleting: false,
    isUndoing: false,
    formatarData: (d: string) => d,
  };

  it('mostra o lote de origem e, por destino, o lote e a ação', () => {
    render(
      <TransferCard
        {...base}
        isExpanded
        transferencia={criarTransferencia({
          status: 'concluida',
          destinos: [
            {
              pasture_destino_id: 'pasto-b',
              pasture_destino_nome: 'Pasto B',
              quantidade: 40,
              lote_destino_id: 'lote-1',
              lote_destino_nome: 'Recria Renomeada',
              acao: 'movido',
            },
          ],
        })}
      />
    );
    expect(screen.getByText('Concluída')).toBeInTheDocument();
    expect(screen.getByText('Lote movido')).toBeInTheDocument();
    // Lote de origem (cabeçalho e detalhe) e lote no destino, cada um no seu lugar
    expect(screen.getByText('Lote Recria A')).toBeInTheDocument();
    expect(screen.getByText('Recria A', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText('Recria Renomeada', { selector: 'strong' })).toBeInTheDocument();
  });

  it('funciona com registros antigos, sem os campos novos', () => {
    render(
      <TransferCard
        {...base}
        isExpanded
        transferencia={criarTransferencia({
          status: 'concluida',
          lote_origem_id: undefined,
          lote_origem_nome: undefined,
          destinos: [{ pasture_destino_id: 'pasto-b', pasture_destino_nome: 'Pasto B', quantidade: 40 }],
        })}
      />
    );
    expect(screen.getAllByText(/Pasto B/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Lote movido|Lote novo criado|Somado ao lote/)).not.toBeInTheDocument();
  });
});
