import type { ConteudoDoFechamentoPublicado, FazendaDaLotacao, Relogio } from '@central/aplicacao';
import type { Resultado } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';
import type { RecalculoDoSobDemanda } from './motorDeDerivados.ts';
import type { FalhaNaFuncao } from './resposta.ts';

export type VersaoDoFechamentoPublicado = { readonly versao: number; readonly vigenteDesde: string };

export type RepositorioDoFechamento = {
  readonly publicar: (registro: {
    readonly fazendaId: string;
    readonly conteudo: ConteudoDoFechamentoPublicado;
    readonly autorId: string;
  }) => Promise<Resultado<VersaoDoFechamentoPublicado, FalhaNaFuncao>>;
};

export type ServidorDoFechamento = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly lerFazenda: (fazendaId: string) => Promise<FazendaDaLotacao | undefined>;
  readonly relogio: Relogio;
  readonly fechamentos: RepositorioDoFechamento;
  readonly recalcularDerivados: RecalculoDoSobDemanda;
};
