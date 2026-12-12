import { criarGerirRegiao, type DependenciasDasRegioes } from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type DependenciasDoServidorDasRegioes = DependenciasDasRegioes & {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
};

export function ligarRegioes(dependencias: DependenciasDoServidorDasRegioes) {
  return {
    lerUsuarioParaAutorizar: dependencias.lerUsuarioParaAutorizar,
    gerir: criarGerirRegiao(dependencias),
  };
}

export type ServidorDasRegioes = ReturnType<typeof ligarRegioes>;
