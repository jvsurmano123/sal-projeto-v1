/**
 * Contrato com a RPC `executar_transferencia` (ver docs/correcoes-revisao-geral/CONTRATO.md, seção 3).
 *
 * Funções puras, compartilhadas entre o envio online (TransferService) e a fila offline (TransferSync),
 * para que os dois caminhos mandem exatamente os mesmos parâmetros.
 */
import type { Transferencia, TransferenciaDestino } from '@/types';

/** Códigos que a RPC `executar_transferencia` pode devolver. */
export type CodigoTransferencia =
  | 'TRANSFERENCIA_CONCLUIDA'
  | 'TRANSFERENCIA_AGUARDANDO_APROVACAO'
  | 'TRANSFERENCIA_JA_PROCESSADA'
  | 'QUANTIDADE_INSUFICIENTE'
  | 'LOTE_ORIGEM_INVALIDO'
  | 'DESTINOS_NAO_FORNECIDOS'
  | 'DESTINO_IGUAL_ORIGEM'
  | 'PERMISSAO_NEGADA'
  | 'NAO_AUTENTICADO'
  | 'NAO_ENCONTRADO'
  | 'DADOS_INVALIDOS';

export type StatusResultadoTransferencia = 'concluida' | 'aguardando_aprovacao';

/** Formato do retorno (jsonb) da RPC. */
export interface RespostaExecutarTransferencia {
  success: boolean;
  code?: CodigoTransferencia | string;
  message?: string;
  status?: StatusResultadoTransferencia | string;
  lote_origem_id?: string | null;
  ja_processada?: boolean;
}

/**
 * Códigos de regra de negócio: reenviar a mesma transferência não muda o resultado.
 * Na fila offline eles não entram em retry; o usuário é avisado.
 */
export const CODIGOS_NAO_RETRYAVEIS: readonly string[] = [
  'QUANTIDADE_INSUFICIENTE',
  'LOTE_ORIGEM_INVALIDO',
  'PERMISSAO_NEGADA',
  'DESTINO_IGUAL_ORIGEM',
  'DESTINOS_NAO_FORNECIDOS',
  'DADOS_INVALIDOS',
];

export function isCodigoNaoRetryavel(code: string | null | undefined): boolean {
  return !!code && CODIGOS_NAO_RETRYAVEIS.includes(code);
}

/** Reenvio de algo que o servidor já aplicou: conta como sucesso. */
export function isJaProcessada(resp: RespostaExecutarTransferencia | null | undefined): boolean {
  return !!resp && (resp.ja_processada === true || resp.code === 'TRANSFERENCIA_JA_PROCESSADA');
}

/**
 * Status real da transferência depois de um retorno com `success: true`.
 * `TRANSFERENCIA_AGUARDANDO_APROVACAO` também vem com `success: true`, mas os animais ainda não foram movidos.
 */
export function statusDoResultado(
  resp: RespostaExecutarTransferencia
): StatusResultadoTransferencia {
  if (resp.status === 'aguardando_aprovacao' || resp.code === 'TRANSFERENCIA_AGUARDANDO_APROVACAO') {
    return 'aguardando_aprovacao';
  }
  return 'concluida';
}

/** Mensagem pt-BR padrão por código, usada quando o servidor não mandar `message`. */
export function mensagemPadrao(code: string | null | undefined): string {
  switch (code) {
    case 'QUANTIDADE_INSUFICIENTE':
      return 'O pasto de origem não tem mais animais suficientes para esta transferência.';
    case 'LOTE_ORIGEM_INVALIDO':
      return 'O lote de origem não está mais ativo neste pasto.';
    case 'PERMISSAO_NEGADA':
      return 'Você não tem permissão para fazer esta transferência.';
    case 'DESTINO_IGUAL_ORIGEM':
      return 'O pasto de destino não pode ser o mesmo da origem.';
    case 'DESTINOS_NAO_FORNECIDOS':
      return 'Nenhum pasto de destino foi informado.';
    case 'DADOS_INVALIDOS':
      return 'Os dados da transferência são inválidos.';
    default:
      return 'Falha na transferência.';
  }
}

/** Item de `p_destinos` como o servidor espera. */
export interface DestinoPayload {
  pasture_destino_id: string;
  pasture_destino_nome: string;
  quantidade: number;
  nome_lote?: string;
}

/**
 * Remove os campos que só existem no app e só manda `nome_lote` para destino vazio
 * (o servidor ignora o nome quando o pasto já tem lote ativo).
 */
export function montarDestinosPayload(destinos: TransferenciaDestino[]): DestinoPayload[] {
  return (destinos ?? []).map((d) => {
    const item: DestinoPayload = {
      pasture_destino_id: d.pasture_destino_id,
      pasture_destino_nome: d.pasture_destino_nome,
      quantidade: d.quantidade,
    };
    const nome = d.nome_lote?.trim();
    if (nome && d.pasto_vazio !== false) {
      item.nome_lote = nome;
    }
    return item;
  });
}

/** Parâmetros nomeados de `executar_transferencia` (assinatura nova, com `p_lote_origem_id`). */
export function montarParametrosExecucao(t: Transferencia, usuarioId: string) {
  return {
    p_transferencia_id: t.id,
    p_pasture_origem_id: t.pasture_origem_id,
    p_tipo: t.tipo,
    p_quantidade_total: t.quantidade_total,
    p_destinos: montarDestinosPayload(t.destinos),
    p_usuario_id: usuarioId,
    p_usuario_nome: t.usuario_nome,
    p_farm_id: t.farm_id,
    p_retiro_origem_nome: t.retiro_origem_nome ?? null,
    p_pasture_origem_nome: t.pasture_origem_nome ?? null,
    p_retiro_destino_id: t.retiro_destino_id ?? null,
    p_retiro_destino_nome: t.retiro_destino_nome ?? null,
    p_lote_origem_id: t.lote_origem_id ?? null,
  };
}

/** Erros de rede (fetch falhou, timeout): a transferência pode ser reenviada com o mesmo id. */
export function isErroDeRede(mensagem: string | null | undefined): boolean {
  return !!mensagem && /failed to fetch|network|fetch failed|load failed|timeout|timed out|abort/i.test(mensagem);
}

/** Status HTTP de gateway/timeout: o pedido pode ter sido aplicado antes da resposta se perder. */
const STATUS_INCERTOS = new Set([0, 408, 502, 503, 504]);

/**
 * O envio pode ter sido aplicado no servidor sem que a resposta chegasse:
 * falha de rede, timeout, 502/503/504 ou cancelamento por tempo (57014).
 * Nesses casos a transferência deve ser reenviada com o MESMO id (o servidor é
 * idempotente por `p_transferencia_id`), nunca refeita com id novo.
 */
export function isResultadoIncerto(
  status: number | null | undefined,
  mensagem: string | null | undefined,
  codigo?: string | null,
): boolean {
  if (codigo === '57014') return true; // statement_timeout
  if (codigo === 'PGRST301' || codigo === '42501') return false;
  if (typeof status === 'number' && STATUS_INCERTOS.has(status)) {
    // status 0 = o fetch nem recebeu resposta; só é incerto se o erro parecer de rede/timeout
    // ou se não houver mensagem nenhuma.
    if (status === 0) return !mensagem || isErroDeRede(mensagem);
    return true;
  }
  return isErroDeRede(mensagem);
}

/**
 * Nome do lote ativo de um pasto como vem de `listar_pastures_disponiveis`.
 * `lote_nome` é a coluna nova; caches antigos só têm `lote_tipo_animal`.
 */
export function nomeDoLoteDoPasto(pasto: {
  lote_nome?: string | null;
  lote_tipo_animal?: string | null;
}): string {
  return pasto.lote_nome?.trim() || pasto.lote_tipo_animal?.trim() || '';
}

/** Pasto sem lote ativo: o servidor cria (ou move) um lote lá e usa `nome_lote`. */
export function isPastoVazio(pasto: { lote_id?: string | null }): boolean {
  return !pasto.lote_id;
}
