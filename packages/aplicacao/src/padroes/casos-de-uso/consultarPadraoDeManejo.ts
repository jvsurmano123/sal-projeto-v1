import {
  autorizar,
  type DocumentoDoPadraoDeManejo,
  type RecusaNosPadroesMaxima,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { RepositorioDoPadraoDeManejo } from '../portas.ts';

export type ErroDeConsultarPadraoDeManejo = RecusaNosPadroesMaxima | FalhaDeConexao;

export type DependenciasDeConsultarPadraoDeManejo = { readonly padroes: RepositorioDoPadraoDeManejo };

export function criarConsultarPadraoDeManejo(dependencias: DependenciasDeConsultarPadraoDeManejo) {
  return async function consultarPadraoDeManejo(
    usuario: UsuarioParaAutorizar,
  ): Promise<Resultado<DocumentoDoPadraoDeManejo | null, ErroDeConsultarPadraoDeManejo>> {
    const autorizado = autorizar(usuario, { tipo: 'editar_padroes_maxima' });
    if (!autorizado.ok) return autorizado;
    return dependencias.padroes.ler();
  };
}
