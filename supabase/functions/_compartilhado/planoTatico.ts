import type { FazendaDaLotacao } from '@central/aplicacao';
import type { EntradaDoPlanoTatico, Fuso, Resultado, SistemaDoPlanoTatico } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';
import type { FalhaNaFuncao } from './resposta.ts';

export type AcaoNoPlanoTatico = 'rascunho' | 'publicar';

export type PedidoDeGravacaoDoPlanoTatico = {
  readonly fazendaId: string;
  readonly ano: number;
  readonly acao: AcaoNoPlanoTatico;
  readonly revisao?: number | undefined;
  readonly periodo: string;
  readonly capacidadeDoConfinamento: number;
  readonly sistemaDoConfinamento: string;
  readonly sistemas: ReadonlyArray<SistemaDoPlanoTatico>;
  readonly entradas: ReadonlyArray<EntradaDoPlanoTatico>;
  readonly meses: ReadonlyArray<unknown>;
};

export type ContextoDaGravacaoDoPlanoTatico = {
  readonly autorId: string;
  readonly fuso: Fuso;
};

export type GravacaoDoPlanoTatico = { readonly versao: number; readonly publicada: boolean };

export type ServidorDoPlanoTatico = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly lerFazenda: (fazendaId: string) => Promise<FazendaDaLotacao | undefined>;
  readonly lerCategoriasPermitidas: (fazendaId: string) => Promise<ReadonlyArray<string>>;
  readonly gravar: (
    pedido: PedidoDeGravacaoDoPlanoTatico,
    contexto: ContextoDaGravacaoDoPlanoTatico,
  ) => Promise<Resultado<GravacaoDoPlanoTatico, FalhaNaFuncao>>;
};
