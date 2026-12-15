import {
  criarPublicarPadraoDocumental,
  criarSalvarRascunhoDoPadrao,
  type Relogio,
  type RepositorioDosPadroesDocumentais,
} from '@central/aplicacao';
import { conferirAntesDePublicar } from '@central/aplicacao/conferencia';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type CasosDeUsoDosPadroesDocumentais = {
  readonly salvarRascunhoDoPadrao: ReturnType<typeof criarSalvarRascunhoDoPadrao>;
  readonly publicarPadraoDocumental: ReturnType<typeof criarPublicarPadraoDocumental>;
};

export type ServidorDosPadroesDocumentais = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly casosDeUsoDoAutor: (autorId: string) => CasosDeUsoDosPadroesDocumentais;
};

export function ligarCasosDeUsoDosPadroesDocumentais(
  padroes: RepositorioDosPadroesDocumentais,
  relogio: Relogio,
): CasosDeUsoDosPadroesDocumentais {
  return {
    salvarRascunhoDoPadrao: criarSalvarRascunhoDoPadrao({ padroes }),
    publicarPadraoDocumental: criarPublicarPadraoDocumental({ padroes, relogio, conferir: conferirAntesDePublicar }),
  };
}
