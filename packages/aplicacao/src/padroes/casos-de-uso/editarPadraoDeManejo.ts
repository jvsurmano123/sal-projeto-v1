import {
  autorizar,
  criarDocumentoVersionado,
  editarRascunho,
  type DocumentoDoPadraoDeManejo,
  type PadraoDeManejoInformado,
  type RecusaNosPadroesMaxima,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { RepositorioDoPadraoDeManejo } from '../portas.ts';

export type ComandoDeEditarPadraoDeManejo = {
  readonly usuario: UsuarioParaAutorizar;
  readonly padrao: PadraoDeManejoInformado;
};

export type ErroDeEditarPadraoDeManejo = RecusaNosPadroesMaxima | FalhaDeConexao;

export type DependenciasDeEditarPadraoDeManejo = { readonly padroes: RepositorioDoPadraoDeManejo };

export function criarEditarPadraoDeManejo(dependencias: DependenciasDeEditarPadraoDeManejo) {
  return async function editarPadraoDeManejo(
    comando: ComandoDeEditarPadraoDeManejo,
  ): Promise<Resultado<DocumentoDoPadraoDeManejo, ErroDeEditarPadraoDeManejo>> {
    const autorizado = autorizar(comando.usuario, { tipo: 'editar_padroes_maxima' });
    if (!autorizado.ok) return autorizado;
    const lido = await dependencias.padroes.ler();
    if (!lido.ok) return lido;
    const documento =
      lido.valor === null ? criarDocumentoVersionado(comando.padrao) : editarRascunho(lido.valor, comando.padrao);
    return dependencias.padroes.salvar(documento);
  };
}
