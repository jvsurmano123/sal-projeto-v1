import { criarRegistrarNotaDoPbc, type RepositorioDasNotasDoPbc } from '@central/aplicacao';
import type { Resultado, VisibilidadeDaNotaDoPbc } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';
import type { ErroDoCasoDeUso } from './falhaDoCasoDeUso.ts';

export type CasosDeUsoDasNotasDoPbc = {
  readonly registrarNotaDoPbc: ReturnType<typeof criarRegistrarNotaDoPbc>;
};

export type ServidorDasNotasDoPbc = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly casosDeUsoDoComando: () => CasosDeUsoDasNotasDoPbc;
};

export function ligarNotasDoPbc(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  gravacao: RepositorioDasNotasDoPbc,
): ServidorDasNotasDoPbc {
  return {
    lerUsuarioParaAutorizar,
    casosDeUsoDoComando: () => ({ registrarNotaDoPbc: criarRegistrarNotaDoPbc({ gravacao }) }),
  };
}

export type CabecalhoDoPbcEmPdf = {
  readonly fazenda: string;
  readonly cliente: string;
  readonly consultora: string;
  readonly alertasCriticos: number;
};

export type NotaDoPbcLida = {
  readonly texto: string;
  readonly autor: string;
  readonly criadaEm: string;
  readonly visibilidade: VisibilidadeDaNotaDoPbc;
};

export type NumeroDoPbcEmPdf = {
  readonly rotulo: string;
  readonly valor: string;
  readonly unidade: string | null;
  readonly detalhe: string | null;
};

export type ConteudoDoPbcEmPdf = {
  readonly fazenda: string;
  readonly cliente: string;
  readonly consultora: string;
  readonly periodo: string;
  readonly geradoEm: Date;
  readonly indiceDeExecucao: { readonly valor: number; readonly palavra: string; readonly composicao: string } | null;
  readonly antesEDepois: {
    readonly linhaDeBase: string;
    readonly itens: ReadonlyArray<{
      readonly rotulo: string;
      readonly antes: string;
      readonly agora: string;
      readonly unidade: string;
      readonly variacao: string;
    }>;
  };
  readonly blocos: ReadonlyArray<{ readonly titulo: string; readonly numeros: ReadonlyArray<NumeroDoPbcEmPdf> }>;
  readonly notas: ReadonlyArray<NotaDoPbcLida>;
  readonly visoesInternas: ReadonlyArray<{ readonly rotulo: string; readonly valor: string }>;
};

export type ServidorDoPbcEmPdf = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly lerCabecalho: (fazendaId: string, token: string) => Promise<Resultado<CabecalhoDoPbcEmPdf, ErroDoCasoDeUso>>;
  readonly lerNotas: (
    fazendaId: string,
    token: string,
  ) => Promise<Resultado<ReadonlyArray<NotaDoPbcLida>, ErroDoCasoDeUso>>;
  readonly gerarPdf: (conteudo: ConteudoDoPbcEmPdf) => Promise<Uint8Array>;
  readonly agora: () => Date;
};
