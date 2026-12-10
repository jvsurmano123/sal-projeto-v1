import {
  criarEntregarDocumento,
  criarEntregarRelatorioDaVisita,
  type DependenciasDeEntregarDocumento,
  type DependenciasDeEntregarRelatorioDaVisita,
} from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ServidorDasEntregas = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly entregarDocumento: ReturnType<typeof criarEntregarDocumento>;
  readonly entregarRelatorioDaVisita: ReturnType<typeof criarEntregarRelatorioDaVisita>;
};

export function ligarEntregasDeDocumentos(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  dependencias: DependenciasDeEntregarDocumento,
  relatorios: DependenciasDeEntregarRelatorioDaVisita,
): ServidorDasEntregas {
  return {
    lerUsuarioParaAutorizar,
    entregarDocumento: criarEntregarDocumento(dependencias),
    entregarRelatorioDaVisita: criarEntregarRelatorioDaVisita(relatorios),
  };
}
