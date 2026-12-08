import type { TipoDoDocumentoDoNucleo } from '@central/contratos';
import { autorizar, falha, type AcaoNaFazenda, type Resultado } from '@central/dominio';
import type { Relogio } from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from './resposta.ts';

export type PedidoDaAprovacao = {
  readonly fazendaId: string;
  readonly tipo: TipoDoDocumentoDoNucleo;
  readonly ano: number | null;
  readonly versao: number;
  readonly acao: 'solicitar' | 'aprovar' | 'devolver';
  readonly comentario: string | null;
};

export type AprovacaoGravada = {
  readonly id: string;
  readonly situacao: 'pendente' | 'aprovada' | 'devolvida';
  readonly decididoPor: string | null;
  readonly decididoEm: string | null;
};

export type DocumentoDaAprovacao = { readonly id: string; readonly requerAprovacao: boolean };

export type VersaoDaAprovacao = { readonly id: string; readonly numero: number; readonly estado: string };

export type PedidoDeSolicitacao = {
  readonly pedido: PedidoDaAprovacao;
  readonly solicitanteId: string;
  readonly versaoId: string;
};

export type PedidoDeDecisao = {
  readonly pedido: PedidoDaAprovacao;
  readonly decididoPor: string;
  readonly documentoId: string;
  readonly versaoId: string;
  readonly decididoEm: string;
};

export type DependenciasDaAprovacao = {
  readonly documento: {
    readonly localizar: (pedido: PedidoDaAprovacao) => Promise<Resultado<DocumentoDaAprovacao, FalhaNaFuncao>>;
    readonly marcarRequerAprovacao: (documentoId: string) => Promise<Resultado<null, FalhaNaFuncao>>;
  };
  readonly versao: {
    readonly localizar: (
      pedido: PedidoDaAprovacao,
      documentoId: string,
    ) => Promise<Resultado<VersaoDaAprovacao, FalhaNaFuncao>>;
  };
  readonly aprovacoes: {
    readonly solicitar: (pedido: PedidoDeSolicitacao) => Promise<Resultado<AprovacaoGravada, FalhaNaFuncao>>;
    readonly decidir: (pedido: PedidoDeDecisao) => Promise<Resultado<AprovacaoGravada, FalhaNaFuncao>>;
  };
  readonly relogio: Relogio;
};

export type AdaptadoresDaAprovacao = Omit<DependenciasDaAprovacao, 'relogio'>;

export type ServidorDaAprovacao = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly executar: (
    pedido: PedidoDaAprovacao,
    usuarioId: string,
  ) => Promise<Resultado<AprovacaoGravada, FalhaNaFuncao>>;
};

const ACAO_DE_PUBLICAR: Readonly<Record<TipoDoDocumentoDoNucleo, AcaoNaFazenda>> = {
  carga_suporte: { tipo: 'publicar_lotacao' },
  planejamento_alimentar: { tipo: 'publicar_planejamento_forrageiro' },
  pan: { tipo: 'publicar_pan' },
  calendario_sanitario: { tipo: 'publicar_calendario_sanitario' },
  tratos: { tipo: 'publicar_tratos' },
};

async function recusaDePermissao(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  usuarioId: string,
  pedido: PedidoDaAprovacao,
): Promise<FalhaNaFuncao | undefined> {
  const autor = await lerUsuarioParaAutorizar(usuarioId);
  const acao = pedido.acao === 'solicitar' ? ACAO_DE_PUBLICAR[pedido.tipo] : { tipo: 'aprovar' as const };
  const permitido = autorizar(autor, acao, { id: pedido.fazendaId });
  return permitido.ok ? undefined : falhaNaFuncao('sem_permissao', { codigo: permitido.erro.codigo });
}

type AtendimentoDaAprovacao = {
  readonly dependencias: DependenciasDaAprovacao;
  readonly pedido: PedidoDaAprovacao;
  readonly usuarioId: string;
  readonly documentoId: string;
  readonly versaoId: string;
};

async function agir({
  dependencias,
  pedido,
  usuarioId,
  documentoId,
  versaoId,
}: AtendimentoDaAprovacao): Promise<Resultado<AprovacaoGravada, FalhaNaFuncao>> {
  if (pedido.acao === 'solicitar') {
    const marcado = await dependencias.documento.marcarRequerAprovacao(documentoId);
    if (!marcado.ok) return marcado;
    return dependencias.aprovacoes.solicitar({ pedido, solicitanteId: usuarioId, versaoId });
  }
  return dependencias.aprovacoes.decidir({
    pedido,
    decididoPor: usuarioId,
    documentoId,
    versaoId,
    decididoEm: new Date(dependencias.relogio.agora()).toISOString(),
  });
}

export function ligarAprovacaoDoDocumento(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  dependencias: DependenciasDaAprovacao,
): ServidorDaAprovacao {
  async function executar(
    pedido: PedidoDaAprovacao,
    usuarioId: string,
  ): Promise<Resultado<AprovacaoGravada, FalhaNaFuncao>> {
    const documento = await dependencias.documento.localizar(pedido);
    if (!documento.ok) return documento;
    const versao = await dependencias.versao.localizar(pedido, documento.valor.id);
    if (!versao.ok) return versao;
    const recusa = await recusaDePermissao(lerUsuarioParaAutorizar, usuarioId, pedido);
    if (recusa !== undefined) return falha(recusa);
    return agir({
      dependencias,
      pedido,
      usuarioId,
      documentoId: documento.valor.id,
      versaoId: versao.valor.id,
    });
  }
  return { lerUsuarioParaAutorizar, executar };
}
