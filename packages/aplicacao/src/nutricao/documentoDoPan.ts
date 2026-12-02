import {
  autorizar,
  ErroInterno,
  falha,
  sucesso,
  versaoVigente,
  type AcaoNaFazenda,
  type DocumentoDoPan,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
  type VersaoDoPan,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { PanGuardado, RepositorioDoPan } from './portas.ts';

export type PedidoDoPan = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly ano: number;
};

export type PanNaoEncontrado = {
  readonly codigo: 'pan_nao_encontrado';
  readonly fazendaId: string;
  readonly ano: number;
};

export type ErroAoAbrirOPan = RecusaNaFazenda | FalhaDeConexao | PanNaoEncontrado;

export type RevisaoLidaPeloNavegador = { readonly revisao: number };

export async function abrirPan(
  pans: RepositorioDoPan,
  { usuario, fazendaId, ano }: PedidoDoPan,
  acao: AcaoNaFazenda,
): Promise<Resultado<PanGuardado, ErroAoAbrirOPan>> {
  const autorizado = autorizar(usuario, acao, { id: fazendaId });
  if (!autorizado.ok) {
    return autorizado;
  }
  const lido = await pans.ler(fazendaId, ano);
  if (!lido.ok) {
    return lido;
  }
  return lido.valor === null ? falha({ codigo: 'pan_nao_encontrado', fazendaId, ano }) : sucesso(lido.valor);
}

export function conteudoEmEdicao(documento: DocumentoDoPan): VersaoDoPan {
  const conteudo = documento.rascunho?.conteudo ?? versaoVigente(documento)?.conteudo;
  if (conteudo === undefined) {
    throw new ErroInterno('documento do PAN sem rascunho e sem versão publicada');
  }
  return conteudo;
}
