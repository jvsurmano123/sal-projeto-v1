import {
  criarGuardarAreaIntegrada,
  criarGuardarVedacaoPlanejada,
  criarRegistrarChuva,
  type RepositorioDaPastagemExtra,
} from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type DependenciasDaPastagemExtra = {
  readonly gravacao: RepositorioDaPastagemExtra;
};

export type CasosDeUsoDaPastagemExtra = {
  readonly guardarAreaIntegrada: ReturnType<typeof criarGuardarAreaIntegrada>;
  readonly registrarChuva: ReturnType<typeof criarRegistrarChuva>;
  readonly guardarVedacaoPlanejada: ReturnType<typeof criarGuardarVedacaoPlanejada>;
};

export type ServidorDaPastagemExtra = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly casosDeUsoDoComando: (chave: string) => CasosDeUsoDaPastagemExtra;
};

export function ligarCasosDeUsoDaPastagemExtra(dependencias: DependenciasDaPastagemExtra): CasosDeUsoDaPastagemExtra {
  return {
    guardarAreaIntegrada: criarGuardarAreaIntegrada(dependencias),
    registrarChuva: criarRegistrarChuva(dependencias),
    guardarVedacaoPlanejada: criarGuardarVedacaoPlanejada(dependencias),
  };
}
