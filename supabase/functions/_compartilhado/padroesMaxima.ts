import {
  criarAjustarPadraoDaFazenda,
  criarEditarPadraoDeManejo,
  criarPublicarPadrao,
  type Relogio,
  type RepositorioDeAjustesDaFazenda,
  type RepositorioDoPadraoDeManejo,
} from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type DependenciasDosPadroesMaxima = {
  readonly padroes: RepositorioDoPadraoDeManejo;
  readonly ajustes: RepositorioDeAjustesDaFazenda;
  readonly relogio: Relogio;
};

export type CasosDeUsoDosPadroesMaxima = {
  readonly editarPadraoDeManejo: ReturnType<typeof criarEditarPadraoDeManejo>;
  readonly publicarPadrao: ReturnType<typeof criarPublicarPadrao>;
  readonly ajustarPadraoDaFazenda: ReturnType<typeof criarAjustarPadraoDaFazenda>;
};

export type ServidorDosPadroesMaxima = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly casosDeUsoDoAutor: (autorId: string) => CasosDeUsoDosPadroesMaxima;
};

export function ligarCasosDeUsoDosPadroesMaxima(
  dependencias: DependenciasDosPadroesMaxima,
): CasosDeUsoDosPadroesMaxima {
  return {
    editarPadraoDeManejo: criarEditarPadraoDeManejo({ padroes: dependencias.padroes }),
    publicarPadrao: criarPublicarPadrao({ padroes: dependencias.padroes, relogio: dependencias.relogio }),
    ajustarPadraoDaFazenda: criarAjustarPadraoDaFazenda(dependencias),
  };
}
