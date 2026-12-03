import { criarDecidirLancamento, criarRegistrarLancamento, type DependenciasDosLancamentos } from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ServidorDosLancamentos = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly registrarLancamento: ReturnType<typeof criarRegistrarLancamento>;
  readonly decidirLancamento: ReturnType<typeof criarDecidirLancamento>;
};

export function ligarLancamentosDoCampo(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  dependencias: DependenciasDosLancamentos,
): ServidorDosLancamentos {
  return {
    lerUsuarioParaAutorizar,
    registrarLancamento: criarRegistrarLancamento(dependencias),
    decidirLancamento: criarDecidirLancamento(dependencias),
  };
}
