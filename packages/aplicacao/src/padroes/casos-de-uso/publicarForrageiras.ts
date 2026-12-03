import {
  autorizar,
  falha,
  paraDiaDaFazenda,
  publicarTabelaDeForrageiras,
  type DocumentoDasForrageiras,
  type ErroDaTabelaDeForrageiras,
  type ErroDePublicacao,
  type Fuso,
  type RecusaNosPadroesMaxima,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { RepositorioDasForrageiras } from '../portas.ts';

export type ComandoDePublicarForrageiras = { readonly usuario: UsuarioParaAutorizar; readonly fuso: Fuso };

export type ErroDePublicarForrageiras =
  RecusaNosPadroesMaxima | FalhaDeConexao | ErroDePublicacao<ErroDaTabelaDeForrageiras>;

export type DependenciasDePublicarForrageiras = {
  readonly forrageiras: RepositorioDasForrageiras;
  readonly relogio: Relogio;
};

export function criarPublicarForrageiras(dependencias: DependenciasDePublicarForrageiras) {
  return async function publicarForrageiras(
    comando: ComandoDePublicarForrageiras,
  ): Promise<Resultado<DocumentoDasForrageiras, ErroDePublicarForrageiras>> {
    const autorizado = autorizar(comando.usuario, { tipo: 'publicar_padroes_maxima' });
    if (!autorizado.ok) return autorizado;
    const lido = await dependencias.forrageiras.ler();
    if (!lido.ok) return lido;
    if (lido.valor === null) return falha({ codigo: 'sem_rascunho' });
    const dia = paraDiaDaFazenda(dependencias.relogio.agora(), comando.fuso);
    const publicado = publicarTabelaDeForrageiras(lido.valor, dia);
    if (!publicado.ok) return publicado;
    return dependencias.forrageiras.salvar(publicado.valor);
  };
}
