import {
  criarDecidirLancamento,
  criarRegistrarLancamento,
  criarRegistrarLancamentos,
  type DependenciasDeRegistrarLancamento,
} from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ServidorDosLancamentos = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly registrarLancamento: ReturnType<typeof criarRegistrarLancamento>;
  readonly registrarLancamentos: ReturnType<typeof criarRegistrarLancamentos>;
  readonly registrarAparelho: DependenciasDeRegistrarLancamento['autores']['registrarAparelho'];
  readonly decidirLancamento: ReturnType<typeof criarDecidirLancamento>;
};

export function ligarLancamentosDoCampo(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  dependencias: DependenciasDeRegistrarLancamento,
): ServidorDosLancamentos {
  return {
    lerUsuarioParaAutorizar,
    registrarLancamento: criarRegistrarLancamento(dependencias),
    registrarLancamentos: criarRegistrarLancamentos(dependencias),
    registrarAparelho: dependencias.autores.registrarAparelho,
    decidirLancamento: criarDecidirLancamento(dependencias),
  };
}
