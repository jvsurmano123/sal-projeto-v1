import { criarEntregarDocumento, type DependenciasDeEntregarDocumento } from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ServidorDasEntregas = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly entregarDocumento: ReturnType<typeof criarEntregarDocumento>;
};

export function ligarEntregasDeDocumentos(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  dependencias: DependenciasDeEntregarDocumento,
): ServidorDasEntregas {
  return { lerUsuarioParaAutorizar, entregarDocumento: criarEntregarDocumento(dependencias) };
}
