import type { DocumentoEntregavel } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { chamarFuncao, type FalhaDoComando } from './chamarFuncao.ts';

export type PedidoDaAprovacaoNaTela = {
  readonly fazendaId: string;
  readonly tipo: DocumentoEntregavel;
  readonly ano: number | null;
  readonly versao: number;
};

export type AprovacaoNaTela = {
  readonly id: string;
  readonly situacao: 'pendente' | 'aprovada' | 'devolvida';
  readonly solicitante: string;
  readonly decididoPor: string | null;
  readonly decididoEm: string | null;
  readonly comentario: string | null;
};

export type AcaoDaAprovacao = 'solicitar' | 'aprovar' | 'devolver';

type LinhaDaAprovacao = {
  readonly id: string;
  readonly situacao: string;
  readonly decidido_em: string | null;
  readonly comentario_decisao: string | null;
  readonly solicitante: { readonly nome: string } | null;
  readonly aprovador: { readonly nome: string } | null;
};

const SITUACOES = ['pendente', 'aprovada', 'devolvida'] as const;

function situacao(valor: string): AprovacaoNaTela['situacao'] | undefined {
  return SITUACOES.find((conhecida) => conhecida === valor);
}

async function versaoDaTela(cliente: ClienteSupabase, pedido: PedidoDaAprovacaoNaTela) {
  const consulta = cliente.from('documento').select('id').eq('fazenda_id', pedido.fazendaId).eq('tipo', pedido.tipo);
  const comAno = pedido.ano === null ? consulta.is('ano', null) : consulta.eq('ano', pedido.ano);
  const documento = await comAno.order('criado_em', { ascending: false }).limit(1).maybeSingle();
  if (documento.error !== null) return falha(falhaDaConsulta(documento.status));
  if (documento.data === null) return sucesso<string | null>(null);
  const versao = await cliente
    .from('documento_versao')
    .select('id')
    .eq('documento_id', documento.data.id)
    .eq('fazenda_id', pedido.fazendaId)
    .eq('numero', pedido.versao)
    .maybeSingle();
  if (versao.error !== null) return falha(falhaDaConsulta(versao.status));
  return sucesso(versao.data === null ? null : versao.data.id);
}

function aprovacaoDaLinha(linha: LinhaDaAprovacao): AprovacaoNaTela | null {
  const convertida = situacao(linha.situacao);
  if (convertida === undefined) return null;
  return {
    id: linha.id,
    situacao: convertida,
    solicitante: linha.solicitante?.nome ?? 'Equipe Máxima',
    decididoPor: linha.aprovador?.nome ?? null,
    decididoEm: linha.decidido_em,
    comentario: linha.comentario_decisao,
  };
}

export function criarLeitorDaAprovacao(cliente: ClienteSupabase) {
  return async (pedido: PedidoDaAprovacaoNaTela): Promise<Resultado<AprovacaoNaTela | null, FalhaDoComando>> => {
    const versao = await versaoDaTela(cliente, pedido);
    if (!versao.ok) return versao;
    if (versao.valor === null) return sucesso(null);
    const lida = await cliente
      .from('aprovacao_do_documento')
      .select(
        'id, situacao, decidido_em, comentario_decisao, solicitante:usuario!aprovacao_do_documento_solicitante_id_fk (nome), aprovador:usuario!aprovacao_do_documento_decidido_por_fk (nome)',
      )
      .eq('documento_versao_id', versao.valor)
      .eq('fazenda_id', pedido.fazendaId)
      .order('criado_em', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lida.error !== null) return falha(falhaDaConsulta(lida.status));
    const linha: LinhaDaAprovacao | null = lida.data;
    return sucesso(linha === null ? null : aprovacaoDaLinha(linha));
  };
}

export function criarGravadorDaAprovacao(cliente: ClienteSupabase) {
  return async (
    pedido: PedidoDaAprovacaoNaTela & { readonly acao: AcaoDaAprovacao; readonly comentario: string | null },
  ): Promise<Resultado<unknown, FalhaDoComando>> =>
    chamarFuncao(cliente, 'aprovar-documento', {
      fazendaId: pedido.fazendaId,
      tipo: pedido.tipo,
      ano: pedido.ano,
      versao: pedido.versao,
      acao: pedido.acao,
      comentario: pedido.comentario,
    });
}
