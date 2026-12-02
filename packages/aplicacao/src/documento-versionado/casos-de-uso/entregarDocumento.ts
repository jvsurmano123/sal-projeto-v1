import {
  autorizar,
  falha,
  sucesso,
  type AcaoNaFazenda,
  type Instante,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import type {
  DocumentoEntregavel,
  EntregaNova,
  EntregaRegistrada,
  ModoDaEntrega,
  VersaoLidaParaEntrega,
  VersaoParaEntrega,
} from '../entrega.ts';
import type {
  ArquivoDeEntregas,
  ChaveDaVersaoParaEntrega,
  GeradorDoPdfDaEntrega,
  LeitorDaVersaoParaEntrega,
} from '../portas.ts';

export type ComandoDeEntregarDocumento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly documento: ChaveDaVersaoParaEntrega;
  readonly modo: ModoDaEntrega;
  readonly comentario: string | null;
};

export type ErroDeEntregarDocumento =
  | RecusaNaFazenda
  | { readonly codigo: 'versao_inexistente'; readonly numero: number }
  | { readonly codigo: 'versao_nao_publicada'; readonly numero: number };

export type DocumentoEntregue =
  | { readonly modo: 'previa'; readonly pdf: Uint8Array }
  | { readonly modo: 'entrega'; readonly entrega: EntregaRegistrada };

export type DependenciasDeEntregarDocumento = {
  readonly versoes: LeitorDaVersaoParaEntrega;
  readonly pdf: GeradorDoPdfDaEntrega;
  readonly arquivo: ArquivoDeEntregas;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

const ACAO_DA_PREVIA: Readonly<Record<DocumentoEntregavel, AcaoNaFazenda>> = {
  carga_suporte: { tipo: 'editar_lotacao' },
  planejamento_alimentar: { tipo: 'editar_planejamento_forrageiro' },
  pan: { tipo: 'editar_pan' },
};

const ACAO_DA_ENTREGA: Readonly<Record<DocumentoEntregavel, AcaoNaFazenda>> = {
  carga_suporte: { tipo: 'publicar_lotacao' },
  planejamento_alimentar: { tipo: 'publicar_planejamento_forrageiro' },
  pan: { tipo: 'publicar_pan' },
};

function acaoDoModo(modo: ModoDaEntrega, tipo: DocumentoEntregavel): AcaoNaFazenda {
  return modo === 'previa' ? ACAO_DA_PREVIA[tipo] : ACAO_DA_ENTREGA[tipo];
}

function exigirPublicada(
  lida: VersaoLidaParaEntrega | undefined,
  numero: number,
): Resultado<VersaoParaEntrega, ErroDeEntregarDocumento> {
  if (lida === undefined) {
    return falha({ codigo: 'versao_inexistente', numero });
  }
  if (lida.situacao === 'nao_publicada') {
    return falha({ codigo: 'versao_nao_publicada', numero });
  }
  return sucesso(lida.versao);
}

function novaEntrega(
  comando: ComandoDeEntregarDocumento,
  versao: VersaoParaEntrega,
  registro: { readonly id: string; readonly entregueEm: Instante },
): EntregaNova {
  return {
    id: registro.id,
    fazendaId: comando.documento.fazendaId,
    documentoVersaoId: versao.id,
    entreguePor: comando.usuario.id,
    entregueEm: registro.entregueEm,
    comentario: comando.comentario,
  };
}

export function criarEntregarDocumento(dependencias: DependenciasDeEntregarDocumento) {
  return async function entregarDocumento(
    comando: ComandoDeEntregarDocumento,
  ): Promise<Resultado<DocumentoEntregue, ErroDeEntregarDocumento>> {
    const { documento, usuario, modo, comentario } = comando;
    const autorizacao = autorizar(usuario, acaoDoModo(modo, documento.tipo), { id: documento.fazendaId });
    if (!autorizacao.ok) {
      return autorizacao;
    }
    const publicada = exigirPublicada(await dependencias.versoes.lerVersao(documento), documento.numero);
    if (!publicada.ok) {
      return publicada;
    }
    const geradoEm = dependencias.relogio.agora();
    const pdf = await dependencias.pdf.gerar({ versao: publicada.valor, geradoEm, comentario });
    if (modo === 'previa') {
      return sucesso({ modo, pdf });
    }
    const registro = { id: dependencias.ids.novoId(), entregueEm: geradoEm };
    const entrega = await dependencias.arquivo.registrar(novaEntrega(comando, publicada.valor, registro), pdf);
    return sucesso({ modo, entrega });
  };
}
