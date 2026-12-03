import {
  criarAbrirConvite,
  criarAceitarConvite,
  criarConvidarPessoa,
  criarRevogarConvite,
  type DependenciasDosConvites,
} from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type DependenciasDoServidorDeConvites = DependenciasDosConvites & {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
};

export function ligarConvites(dependencias: DependenciasDoServidorDeConvites) {
  return {
    lerUsuarioParaAutorizar: dependencias.lerUsuarioParaAutorizar,
    convidar: criarConvidarPessoa(dependencias),
    revogar: criarRevogarConvite(dependencias),
    abrir: criarAbrirConvite(dependencias),
    aceitar: criarAceitarConvite(dependencias),
  };
}

export type ServidorDeConvites = ReturnType<typeof ligarConvites>;
