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
import type { Relogio } from '../../compartilhado/portas.ts';
import type {
  DocumentoEntregavel,
  EntregaNova,
  EntregaRegistrada,
  ModoDaEntrega,
  ModoDoPedido,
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
  readonly comentario: string | null;
} & ModoDoPedido;

export type ErroDeEntregarDocumento =
  | RecusaNaFazenda
  | { readonly codigo: 'versao_inexistente'; readonly numero: number }
  | { readonly codigo: 'versao_nao_publicada'; readonly numero: number }
  | { readonly codigo: 'chave_de_outra_entrega'; readonly entregaId: string }
  | { readonly codigo: 'tipo_sem_pdf'; readonly tipo: DocumentoEntregavel };

export type DocumentoEntregue =
  | { readonly modo: 'previa'; readonly pdf: Uint8Array }
  | { readonly modo: 'entrega'; readonly entrega: EntregaRegistrada };

export type DependenciasDeEntregarDocumento = {
  readonly versoes: LeitorDaVersaoParaEntrega;
  readonly pdf: GeradorDoPdfDaEntrega;
  readonly arquivo: ArquivoDeEntregas;
  readonly relogio: Relogio;
};

const ACAO_DA_PREVIA: Readonly<Record<DocumentoEntregavel, AcaoNaFazenda>> = {
  carga_suporte: { tipo: 'editar_lotacao' },
  planejamento_alimentar: { tipo: 'editar_planejamento_forrageiro' },
  pan: { tipo: 'editar_pan' },
  fechamento_consumo: { tipo: 'visitar_fazenda' },
};

const ACAO_DA_ENTREGA: Readonly<Record<DocumentoEntregavel, AcaoNaFazenda>> = {
  carga_suporte: { tipo: 'publicar_lotacao' },
  planejamento_alimentar: { tipo: 'publicar_planejamento_forrageiro' },
  pan: { tipo: 'publicar_pan' },
  fechamento_consumo: { tipo: 'visitar_fazenda' },
};

const TEM_PDF: Readonly<Record<DocumentoEntregavel, boolean>> = {
  carga_suporte: true,
  planejamento_alimentar: true,
  pan: true,
  fechamento_consumo: false,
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

function entregaRepetida(
  existente: EntregaRegistrada,
  versao: VersaoParaEntrega,
): Resultado<DocumentoEntregue, ErroDeEntregarDocumento> {
  if (existente.documentoVersaoId !== versao.id) {
    return falha({ codigo: 'chave_de_outra_entrega', entregaId: existente.id });
  }
  return sucesso({ modo: 'entrega', entrega: existente });
}

async function registrarEntrega(
  dependencias: DependenciasDeEntregarDocumento,
  comando: ComandoDeEntregarDocumento & { readonly modo: 'entrega' },
  versao: VersaoParaEntrega,
): Promise<Resultado<DocumentoEntregue, ErroDeEntregarDocumento>> {
  const chave = { fazendaId: comando.documento.fazendaId, id: comando.entregaId };
  const existente = await dependencias.arquivo.buscar(chave);
  if (existente !== undefined) return entregaRepetida(existente, versao);
  const entregueEm = dependencias.relogio.agora();
  const pdf = await dependencias.pdf.gerar({ versao, geradoEm: entregueEm, comentario: comando.comentario });
  const registro = { id: comando.entregaId, entregueEm };
  const entrega = await dependencias.arquivo.registrar(novaEntrega(comando, versao, registro), pdf);
  return sucesso({ modo: 'entrega', entrega });
}

export function criarEntregarDocumento(dependencias: DependenciasDeEntregarDocumento) {
  return async function entregarDocumento(
    comando: ComandoDeEntregarDocumento,
  ): Promise<Resultado<DocumentoEntregue, ErroDeEntregarDocumento>> {
    const { documento, usuario } = comando;
    const autorizacao = autorizar(usuario, acaoDoModo(comando.modo, documento.tipo), { id: documento.fazendaId });
    if (!autorizacao.ok) {
      return autorizacao;
    }
    if (!TEM_PDF[documento.tipo]) {
      return falha({ codigo: 'tipo_sem_pdf', tipo: documento.tipo });
    }
    const publicada = exigirPublicada(await dependencias.versoes.lerVersao(documento), documento.numero);
    if (!publicada.ok) {
      return publicada;
    }
    if (comando.modo === 'entrega') {
      return registrarEntrega(dependencias, comando, publicada.valor);
    }
    const geradoEm = dependencias.relogio.agora();
    const pdf = await dependencias.pdf.gerar({ versao: publicada.valor, geradoEm, comentario: comando.comentario });
    return sucesso({ modo: 'previa', pdf });
  };
}
