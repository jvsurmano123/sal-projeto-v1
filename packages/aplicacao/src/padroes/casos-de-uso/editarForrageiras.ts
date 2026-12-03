import {
  autorizar,
  criarDocumentoVersionado,
  editarRascunho,
  type DocumentoDasForrageiras,
  type RecusaNosPadroesMaxima,
  type Resultado,
  type TabelaDeForrageirasInformada,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { RepositorioDasForrageiras } from '../portas.ts';

export type ComandoDeEditarForrageiras = {
  readonly usuario: UsuarioParaAutorizar;
  readonly tabela: TabelaDeForrageirasInformada;
};

export type ErroDeEditarForrageiras = RecusaNosPadroesMaxima | FalhaDeConexao;

export type DependenciasDeEditarForrageiras = { readonly forrageiras: RepositorioDasForrageiras };

export function criarEditarForrageiras(dependencias: DependenciasDeEditarForrageiras) {
  return async function editarForrageiras(
    comando: ComandoDeEditarForrageiras,
  ): Promise<Resultado<DocumentoDasForrageiras, ErroDeEditarForrageiras>> {
    const autorizado = autorizar(comando.usuario, { tipo: 'editar_padroes_maxima' });
    if (!autorizado.ok) return autorizado;
    const lido = await dependencias.forrageiras.ler();
    if (!lido.ok) return lido;
    const documento =
      lido.valor === null ? criarDocumentoVersionado(comando.tabela) : editarRascunho(lido.valor, comando.tabela);
    return dependencias.forrageiras.salvar(documento);
  };
}
