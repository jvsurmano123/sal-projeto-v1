import {
  criarAcaoDoConsultorNaSugestao,
  criarDecidirSugestaoPelaFazenda,
  type DependenciasDasSugestoes,
} from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ServidorDasSugestoes = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly decidirPelaFazenda: ReturnType<typeof criarDecidirSugestaoPelaFazenda>;
  readonly agirComoConsultor: ReturnType<typeof criarAcaoDoConsultorNaSugestao>;
};

export function ligarSugestoes(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  dependencias: DependenciasDasSugestoes,
): ServidorDasSugestoes {
  return {
    lerUsuarioParaAutorizar,
    decidirPelaFazenda: criarDecidirSugestaoPelaFazenda(dependencias),
    agirComoConsultor: criarAcaoDoConsultorNaSugestao(dependencias.sugestoes),
  };
}
