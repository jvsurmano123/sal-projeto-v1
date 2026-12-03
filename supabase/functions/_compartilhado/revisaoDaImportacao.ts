import { criarConcluirRevisaoDaImportacao, type Relogio, type RegistroDaConclusaoDaRevisao } from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ServidorDaRevisaoDaImportacao = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly concluirRevisaoDaImportacao: ReturnType<typeof criarConcluirRevisaoDaImportacao>;
};

export function ligarRevisaoDaImportacao(dependencias: {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly conclusao: RegistroDaConclusaoDaRevisao;
  readonly relogio: Relogio;
}): ServidorDaRevisaoDaImportacao {
  return {
    lerUsuarioParaAutorizar: dependencias.lerUsuarioParaAutorizar,
    concluirRevisaoDaImportacao: criarConcluirRevisaoDaImportacao(dependencias),
  };
}
