import {
  autorizar,
  falha,
  paraDiaDaFazenda,
  publicarPadraoDeManejo,
  type DocumentoDoPadraoDeManejo,
  type ErroDePublicacao,
  type ErroDoPadraoDeManejo,
  type Fuso,
  type RecusaNosPadroesMaxima,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { RepositorioDoPadraoDeManejo } from '../portas.ts';

export type ComandoDePublicarPadrao = { readonly usuario: UsuarioParaAutorizar; readonly fuso: Fuso };

export type ErroDePublicarPadrao = RecusaNosPadroesMaxima | FalhaDeConexao | ErroDePublicacao<ErroDoPadraoDeManejo>;

export type DependenciasDePublicarPadrao = {
  readonly padroes: RepositorioDoPadraoDeManejo;
  readonly relogio: Relogio;
};

export function criarPublicarPadrao(dependencias: DependenciasDePublicarPadrao) {
  return async function publicarPadrao(
    comando: ComandoDePublicarPadrao,
  ): Promise<Resultado<DocumentoDoPadraoDeManejo, ErroDePublicarPadrao>> {
    const autorizado = autorizar(comando.usuario, { tipo: 'publicar_padroes_maxima' });
    if (!autorizado.ok) return autorizado;
    const lido = await dependencias.padroes.ler();
    if (!lido.ok) return lido;
    if (lido.valor === null) return falha({ codigo: 'sem_rascunho' });
    const publicado = publicarPadraoDeManejo(lido.valor, paraDiaDaFazenda(dependencias.relogio.agora(), comando.fuso));
    if (!publicado.ok) return publicado;
    return dependencias.padroes.salvar(publicado.valor);
  };
}
