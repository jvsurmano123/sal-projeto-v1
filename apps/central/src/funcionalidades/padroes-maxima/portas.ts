import type { Resultado } from '@central/dominio';
import type { ConteudoDoPadraoDeTabela, TipoDePadraoDeTabela } from '@central/contratos';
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
  readonly metas: ResumoDoPadraoDeTabela | null;
  readonly trilha: ResumoDoPadraoDeTabela | null;
  readonly insumos: ResumoDoPadraoDeTabela | null;
  readonly km: ResumoDoPadraoDeTabela | null;
  readonly modelosSanitarios: ResumoDoPadraoDeTabela | null;
  readonly alertas: ResumoDoPadraoDeTabela | null;
  readonly saude: ResumoDoPadraoDeTabela | null;
  readonly roteiro: ResumoDoPadraoDeTabela | null;
};

type ConteudoDeCategorias = Extract<ConteudoDoPadraoDeTabela, { readonly tipo: 'categorias' }>['categorias'];
type ConteudoDeRacas = Extract<ConteudoDoPadraoDeTabela, { readonly tipo: 'racas' }>['racas'];
type ConteudoDeCausas = Extract<ConteudoDoPadraoDeTabela, { readonly tipo: 'causas_morte' }>['causasMorte'];
type ConteudoDeInsumos = Extract<ConteudoDoPadraoDeTabela, { readonly tipo: 'insumos' }>['insumos'];

export type LinhaDeCategoriaDoPadrao = ConteudoDeCategorias[number] & { readonly id: string };
export type LinhaDeRacaDoPadrao = ConteudoDeRacas[number] & { readonly id: string };
export type LinhaDeCausaDoPadrao = ConteudoDeCausas[number] & { readonly id: string };
export type LinhaDeInsumoDoPadrao = ConteudoDeInsumos[number] & { readonly id: string };

type CabecalhoDaTabelaPublicada = {
  readonly versao: number;
  readonly publicadaEm: string | null;
};

export type ConteudoPublicadoDeTabela =
  | (CabecalhoDaTabelaPublicada & {
      readonly tipo: 'categorias';
      readonly categorias: ReadonlyArray<LinhaDeCategoriaDoPadrao>;
    })
  | (CabecalhoDaTabelaPublicada & {
      readonly tipo: 'racas';
      readonly racas: ReadonlyArray<LinhaDeRacaDoPadrao>;
    })
  | (CabecalhoDaTabelaPublicada & {
      readonly tipo: 'causas_morte';
      readonly causasMorte: ReadonlyArray<LinhaDeCausaDoPadrao>;
    })
  | (CabecalhoDaTabelaPublicada & {
      readonly tipo: 'insumos';
      readonly insumos: ReadonlyArray<LinhaDeInsumoDoPadrao>;
    });

export type PedidoDePublicacaoDaTabela = {
  readonly tipo: TipoDePadraoDeTabela;
  readonly conteudo: ConteudoDoPadraoDeTabela;
  readonly chaveDePedido: string;
};

export type PadroesDeTabelaNaCentral = {
  readonly lerResumo: () => Promise<Resultado<ResumoDosPadroesDeTabela, { readonly codigo: string }>>;
  readonly lerConteudo: (
    tipo: TipoDePadraoDeTabela,
  ) => Promise<Resultado<ConteudoPublicadoDeTabela, { readonly codigo: string }>>;
  readonly publicar: (pedido: PedidoDePublicacaoDaTabela) => Promise<Resultado<number, { readonly codigo: string }>>;
};
