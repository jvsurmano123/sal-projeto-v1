import type { Resultado } from '@central/dominio';
import type { CategoriasDeExemplo, FatoresDeExemplo, MetasDeExemplo, TabelaDoPadraoDeExemplo } from './tipos.ts';
import type {
  CausasERacasDeExemplo,
  PopDeExemplo,
  RoteiroDeExemplo,
  SaudeDeExemplo,
  TrilhaDeExemplo,
} from './tiposDosEditores.ts';

export type * from './tipos.ts';
export type * from './tiposDosEditores.ts';

export type LeituraDeExemplo<T> = () => Promise<Resultado<T, { readonly codigo: string }>>;

export type ExemplosDosPadroes = {
  readonly lerCategorias: LeituraDeExemplo<CategoriasDeExemplo>;
  readonly lerFatores: LeituraDeExemplo<FatoresDeExemplo>;
  readonly lerInsumos: LeituraDeExemplo<TabelaDoPadraoDeExemplo>;
  readonly lerModelosSanitarios: LeituraDeExemplo<TabelaDoPadraoDeExemplo>;
  readonly lerMetas: LeituraDeExemplo<MetasDeExemplo>;
  readonly lerAlertas: LeituraDeExemplo<TabelaDoPadraoDeExemplo>;
  readonly lerSaude: LeituraDeExemplo<SaudeDeExemplo>;
  readonly lerRoteiro: LeituraDeExemplo<RoteiroDeExemplo>;
  readonly lerRecomendacoes: LeituraDeExemplo<TabelaDoPadraoDeExemplo>;
  readonly lerPop: LeituraDeExemplo<PopDeExemplo>;
  readonly lerCausasERacas: LeituraDeExemplo<CausasERacasDeExemplo>;
  readonly lerTrilha: LeituraDeExemplo<TrilhaDeExemplo>;
};

export type ResumoDoPadraoDeTabela = { readonly versao: number; readonly publicadaEm: string };

export type ResumoDosPadroesDeTabela = {
  readonly categorias: ResumoDoPadraoDeTabela | null;
  readonly racas: ResumoDoPadraoDeTabela | null;
  readonly causas: ResumoDoPadraoDeTabela | null;
};

export type PadroesDeTabelaNaCentral = {
  readonly lerResumo: () => Promise<Resultado<ResumoDosPadroesDeTabela, { readonly codigo: string }>>;
};
