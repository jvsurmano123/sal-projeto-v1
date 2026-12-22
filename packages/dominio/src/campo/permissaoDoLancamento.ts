import {
  autorizar,
  type AcaoNaFazenda,
  type Autorizacao,
  type RecusaNaFazenda,
  type UsuarioParaAutorizar,
} from '../autorizacao/autorizar.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import { falha, sucesso } from '../compartilhado/resultado.ts';
import { acharLote, recusar, retiroDoPasto } from './apoio.ts';
import type { ErroDoCampo, FatoDoCampo, FatoDoTipo, PayloadsDoCampo, TipoDeLancamento } from './lancamento.ts';
import type { PacoteDoCampo } from './pacoteDoCampo.ts';

type Acoes = Resultado<ReadonlyArray<AcaoNaFazenda>, ErroDoCampo>;

type AcaoPorRetiro =
  'lancar_distribuicao' | 'lancar_rebanho' | 'lancar_pasto_e_chuva' | 'dar_baixa_sanitaria' | 'dar_baixa_de_tratos';

function noRetiro(tipo: AcaoPorRetiro, retiroId: string | undefined): Acoes {
  return retiroId === undefined ? recusar('retiro_nao_encontrado') : sucesso([{ tipo, retiroId }]);
}

function doLote(pacote: PacoteDoCampo, tipo: AcaoPorRetiro, loteId: string): Acoes {
  const lote = acharLote(pacote, loteId);
  if (lote === undefined) return recusar('lote_nao_encontrado', 'loteId');
  return noRetiro(tipo, retiroDoPasto(pacote, lote.pastoId));
}

type AcoesPorTipo = {
  readonly [T in TipoDeLancamento]: (pacote: PacoteDoCampo, payload: PayloadsDoCampo[T]) => Acoes;
};

const fixa = (acao: AcaoNaFazenda) => () => sucesso([acao]);

const noRebanho = (pacote: PacoteDoCampo, { loteId }: { readonly loteId: string }) =>
  doLote(pacote, 'lancar_rebanho', loteId);

function acoesDaTransferencia(
  pacote: PacoteDoCampo,
  loteId: string,
  destinos: ReadonlyArray<{ readonly pastoId: string }>,
): Acoes {
  const lote = acharLote(pacote, loteId);
  if (lote === undefined) return recusar('lote_nao_encontrado', 'loteId');
  const retiroDaOrigem = retiroDoPasto(pacote, lote.pastoId);
  if (retiroDaOrigem === undefined) return recusar('retiro_nao_encontrado', 'loteId');
  const retirosDeDestino = destinos.map((destino) => retiroDoPasto(pacote, destino.pastoId));
  if (retirosDeDestino.some((retiro) => retiro === undefined)) return recusar('pasto_nao_encontrado', 'destinos');
  const todosNoMesmoRetiro = retirosDeDestino.every((retiro) => retiro === retiroDaOrigem);
  if (!todosNoMesmoRetiro) return sucesso([{ tipo: 'transferir_entre_pastos' }]);
  return sucesso([{ tipo: 'transferir_no_mesmo_retiro' }, { tipo: 'lancar_rebanho', retiroId: retiroDaOrigem }]);
}

const ACOES: AcoesPorTipo = {
  distribuicao: acoesDaDistribuicao,
  batida: fixa({ tipo: 'lancar_batida' }),
  estoque_entrada: fixa({ tipo: 'lancar_entrada_e_baixa_de_insumo' }),
  estoque_baixa: fixa({ tipo: 'lancar_entrada_e_baixa_de_insumo' }),
  estoque_ajuste: fixa({ tipo: 'ajustar_estoque' }),
  nascimento: noRebanho,
  morte: noRebanho,
  pesagem: noRebanho,
  mudanca_categoria: noRebanho,
  desmama: noRebanho,
  transferencia: (pacote, { loteId, destinos }) => acoesDaTransferencia(pacote, loteId, destinos),
  compra: fixa({ tipo: 'comprar_vender_ou_abater' }),
  venda: fixa({ tipo: 'comprar_vender_ou_abater' }),
  abate: fixa({ tipo: 'comprar_vender_ou_abater' }),
  avaliacao_pasto: (pacote, { pastoId }) => noRetiro('lancar_pasto_e_chuva', retiroDoPasto(pacote, pastoId)),
  chuva: (_, { retiroId }) => noRetiro('lancar_pasto_e_chuva', retiroId),
  vedacao: (_, { realizado }) => sucesso([{ tipo: realizado === true ? 'confirmar_vedacao' : 'registrar_vedacao' }]),
  aplicacao_sanitaria: (pacote, { loteId }) => doLote(pacote, 'dar_baixa_sanitaria', loteId),
  trato_executado: (pacote, { pastoId }) => noRetiro('dar_baixa_de_tratos', retiroDoPasto(pacote, pastoId)),
  acao_feita: (pacote, { acaoId }) => daAcao(pacote, acaoId),
  acao_comentada: fixa({ tipo: 'ver_a_fazenda' }),
  visita_aberta: fixa({ tipo: 'visitar_fazenda' }),
  roteiro_item: fixa({ tipo: 'visitar_fazenda' }),
  observacao: fixa({ tipo: 'visitar_fazenda' }),
  odometro_inicial: fixa({ tipo: 'visitar_fazenda' }),
  odometro_final: fixa({ tipo: 'visitar_fazenda' }),
  visita_encerrada: fixa({ tipo: 'visitar_fazenda' }),
  acao_gerada: fixa({ tipo: 'visitar_fazenda' }),
  acao_validada: fixa({ tipo: 'validar_acao' }),
  acao_reaberta: fixa({ tipo: 'validar_acao' }),
};

function acoesDaDistribuicao(pacote: PacoteDoCampo, payload: PayloadsDoCampo['distribuicao']): Acoes {
  const { modo, cochoId, corrigeLancamentoId } = payload;
  const lancar: Acoes =
    modo === 'retroativo'
      ? sucesso([{ tipo: 'lancar_distribuicao_retroativa' }])
      : noRetiro('lancar_distribuicao', retiroDoCocho(pacote, cochoId));
  if (!lancar.ok || corrigeLancamentoId === undefined) return lancar;
  const anterior = pacote.eventos.find(({ id }) => id === corrigeLancamentoId);
  if (anterior === undefined) return recusar('lancamento_anterior_nao_encontrado', 'corrigeLancamentoId');
  return sucesso([...lancar.valor, { tipo: 'corrigir_evento', autorId: anterior.autorId, mes: 'aberto' }]);
}

function retiroDoCocho(pacote: PacoteDoCampo, cochoId: string): string | undefined {
  return retiroDoPasto(pacote, pacote.cochos.find(({ id }) => id === cochoId)?.pastoId ?? null);
}

function daAcao(pacote: PacoteDoCampo, acaoId: string): Acoes {
  const acao = pacote.acoes.find(({ id }) => id === acaoId);
  if (acao === undefined) return recusar('acao_nao_encontrada', 'acaoId');
  return sucesso([{ tipo: 'marcar_acao_como_feita', responsavelId: acao.responsavelId }]);
}

export function acoesDoLancamento<T extends TipoDeLancamento>(pacote: PacoteDoCampo, fato: FatoDoTipo<T>): Acoes {
  return ACOES[fato.tipo](pacote, fato.payload);
}

export function decisaoDaTransferencia(pedido: {
  readonly pacote: PacoteDoCampo;
  readonly payload: PayloadsDoCampo['transferencia'];
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
}): Autorizacao['decisao'] | null {
  const { pacote, payload, usuario, fazendaId } = pedido;
  const acoes = acoesDaTransferencia(pacote, payload.loteId, payload.destinos);
  if (!acoes.ok) return null;
  let decisao: Autorizacao['decisao'] = 'pode';
  for (const acao of acoes.valor) {
    const autorizado = autorizar(usuario, acao, { id: fazendaId });
    if (!autorizado.ok) return null;
    if (autorizado.valor.decisao === 'pode_com_aprovacao') decisao = 'pode_com_aprovacao';
  }
  return decisao;
}

export function autorizarLancamento(
  pacote: PacoteDoCampo,
  fato: FatoDoCampo,
  usuario: UsuarioParaAutorizar,
): Resultado<Autorizacao['decisao'], ErroDoCampo | RecusaNaFazenda> {
  const acoes = acoesDoLancamento(pacote, fato);
  if (!acoes.ok) return acoes;
  let decisao: Autorizacao['decisao'] = 'pode';
  for (const acao of acoes.valor) {
    const autorizado = autorizar(usuario, acao, { id: pacote.fazendaId });
    if (!autorizado.ok) return falha(autorizado.erro);
    if (autorizado.valor.decisao === 'pode_com_aprovacao') decisao = 'pode_com_aprovacao';
  }
  return sucesso(decisao);
}
