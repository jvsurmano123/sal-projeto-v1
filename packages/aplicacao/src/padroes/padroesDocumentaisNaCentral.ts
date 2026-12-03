import type {
  ConteudoDoPadraoDocumental,
  DocumentoDoPadraoDocumental,
  Resultado,
  TipoDePadraoDocumental,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { Leitura } from '../compartilhado/portas.ts';

export type FalhaDoPedidoDoPadrao =
  | FalhaDeConexao
  | { readonly codigo: 'sem_permissao' }
  | { readonly codigo: 'recusado'; readonly motivo: string };

export type EnvioDoPadrao = Promise<Resultado<null, FalhaDoPedidoDoPadrao>>;

export type PadroesDocumentaisNaCentral = {
  readonly lerPadraoDocumental: (tipo: TipoDePadraoDocumental) => Leitura<DocumentoDoPadraoDocumental | null>;
  readonly salvarRascunhoDoPadrao: (conteudo: ConteudoDoPadraoDocumental) => EnvioDoPadrao;
  readonly publicarPadraoDocumental: (tipo: TipoDePadraoDocumental) => EnvioDoPadrao;
};
