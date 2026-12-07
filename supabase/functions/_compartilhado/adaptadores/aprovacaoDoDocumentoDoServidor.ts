import type { GeradorDeId } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type {
  AdaptadoresDaAprovacao,
  AprovacaoGravada,
  DocumentoDaAprovacao,
  PedidoDaAprovacao,
  PedidoDeDecisao,
  PedidoDeSolicitacao,
  VersaoDaAprovacao,
} from '../aprovacaoDoDocumento.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../resposta.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

type LinhaDaAprovacao = {
  readonly id: string;
  readonly situacao: string;
  readonly decidido_por: string | null;
  readonly decidido_em: string | null;
};

function situacaoConhecida(situacao: string): AprovacaoGravada['situacao'] {
  return situacao === 'aprovada' ? 'aprovada' : situacao === 'devolvida' ? 'devolvida' : 'pendente';
}

function daLinha(linha: LinhaDaAprovacao): AprovacaoGravada {
  return {
    id: linha.id,
    situacao: situacaoConhecida(linha.situacao),
    decididoPor: linha.decidido_por,
    decididoEm: linha.decidido_em,
  };
}

async function localizarDocumento(
  cliente: ClienteDoServidor,
  pedido: PedidoDaAprovacao,
): Promise<Resultado<DocumentoDaAprovacao, FalhaNaFuncao>> {
  const consulta = cliente
    .from('documento')
    .select('id, requer_aprovacao')
    .eq('fazenda_id', pedido.fazendaId)
    .eq('tipo', pedido.tipo);
  const comAno = pedido.tipo === 'carga_suporte' ? consulta.is('ano', null) : consulta.eq('ano', pedido.ano ?? 0);
  const lido = await comAno.order('criado_em', { ascending: false }).limit(1).maybeSingle();
  if (lido.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  if (lido.data === null) return falha(falhaNaFuncao('regra', { codigo: 'documento_inexistente' }));
  return sucesso<DocumentoDaAprovacao>({ id: lido.data.id, requerAprovacao: lido.data.requer_aprovacao });
}

async function localizarVersao(
  cliente: ClienteDoServidor,
  pedido: PedidoDaAprovacao,
  documentoId: string,
): Promise<Resultado<VersaoDaAprovacao, FalhaNaFuncao>> {
  const lida = await cliente
    .from('documento_versao')
    .select('id, numero, estado')
    .eq('documento_id', documentoId)
    .eq('fazenda_id', pedido.fazendaId)
    .eq('numero', pedido.versao)
    .maybeSingle();
  if (lida.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  if (lida.data === null) return falha(falhaNaFuncao('regra', { codigo: 'versao_inexistente' }));
  return sucesso<VersaoDaAprovacao>(lida.data);
}

async function marcarRequerAprovacao(
  cliente: ClienteDoServidor,
  documentoId: string,
): Promise<Resultado<null, FalhaNaFuncao>> {
  const atualizado = await cliente.from('documento').update({ requer_aprovacao: true }).eq('id', documentoId);
  return atualizado.error === null ? sucesso(null) : falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
}

async function lerAprovacaoPendente(
  cliente: ClienteDoServidor,
  fazendaId: string,
  versaoId: string,
): Promise<Resultado<LinhaDaAprovacao | null, FalhaNaFuncao>> {
  const pendente = await cliente
    .from('aprovacao_do_documento')
    .select('id, situacao, decidido_por, decidido_em')
    .eq('documento_versao_id', versaoId)
    .eq('fazenda_id', fazendaId)
    .eq('situacao', 'pendente')
    .maybeSingle();
  if (pendente.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  return sucesso(pendente.data);
}

async function solicitar(
  cliente: ClienteDoServidor,
  ids: GeradorDeId,
  pedido: PedidoDeSolicitacao,
): Promise<Resultado<AprovacaoGravada, FalhaNaFuncao>> {
  const pendente = await lerAprovacaoPendente(cliente, pedido.pedido.fazendaId, pedido.versaoId);
  if (!pendente.ok) return pendente;
  if (pendente.valor !== null) return sucesso(daLinha(pendente.valor));
  const criada = await cliente
    .from('aprovacao_do_documento')
    .insert({
      id: ids.gerar(),
      fazenda_id: pedido.pedido.fazendaId,
      documento_versao_id: pedido.versaoId,
      solicitante_id: pedido.solicitanteId,
      situacao: 'pendente',
      comentario_solicitante: pedido.pedido.comentario,
    })
    .select('id, situacao, decidido_por, decidido_em')
    .single();
  if (criada.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  return sucesso(daLinha(criada.data));
}

async function decidir(
  cliente: ClienteDoServidor,
  pedido: PedidoDeDecisao,
): Promise<Resultado<AprovacaoGravada, FalhaNaFuncao>> {
  const pendente = await lerAprovacaoPendente(cliente, pedido.pedido.fazendaId, pedido.versaoId);
  if (!pendente.ok) return pendente;
  if (pendente.valor === null) return falha(falhaNaFuncao('regra', { codigo: 'sem_aprovacao_pendente' }));
  const decisao = pedido.pedido.acao === 'aprovar' ? 'aprovada' : 'devolvida';
  const decidida = await cliente
    .from('aprovacao_do_documento')
    .update({
      situacao: decisao,
      decidido_por: pedido.decididoPor,
      decidido_em: pedido.decididoEm,
      comentario_decisao: pedido.pedido.comentario,
    })
    .eq('id', pendente.valor.id)
    .eq('situacao', 'pendente')
    .select('id, situacao, decidido_por, decidido_em')
    .single();
  if (decidida.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  if (decisao === 'aprovada') {
    await cliente.from('documento').update({ requer_aprovacao: false }).eq('id', pedido.documentoId);
  }
  return sucesso(daLinha(decidida.data));
}

export function criarDependenciasDaAprovacao(cliente: ClienteDoServidor, ids: GeradorDeId): AdaptadoresDaAprovacao {
  return {
    documento: {
      localizar: (pedido) => localizarDocumento(cliente, pedido),
      marcarRequerAprovacao: (documentoId) => marcarRequerAprovacao(cliente, documentoId),
    },
    versao: { localizar: (pedido, documentoId) => localizarVersao(cliente, pedido, documentoId) },
    aprovacoes: {
      solicitar: (pedido) => solicitar(cliente, ids, pedido),
      decidir: (pedido) => decidir(cliente, pedido),
    },
  };
}
