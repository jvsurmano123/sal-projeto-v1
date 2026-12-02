import type {
  CabecasDaCategoria,
  CategoriaAnimal,
  CustoPorKg,
  DocumentoDoPan,
  Fracao,
  GramasPorCabecaDia,
  PesoDoSaco,
  TipoDePadrao,
} from '@central/dominio';
import type { Leitura } from '../compartilhado/portas.ts';

export type { Leitura } from '../compartilhado/portas.ts';

export type SuplementoDaFazenda = {
  readonly id: string;
  readonly nome: string;
  readonly consumoDeReferencia: GramasPorCabecaDia | null;
};

export type EmbalagemAtiva = { readonly suplementoId: string; readonly pesoDoSaco: PesoDoSaco };

export type IngredienteDaFormula = { readonly insumoId: string; readonly inclusao: Fracao };

export type FormulaVigente = {
  readonly suplementoId: string;
  readonly ingredientes: ReadonlyArray<IngredienteDaFormula>;
};

export type CustoDoInsumo = { readonly insumoId: string; readonly custo: CustoPorKg };

export type LeitorDeNutricao = {
  readonly lerSuplementos: (fazendaId: string) => Leitura<ReadonlyArray<SuplementoDaFazenda>>;
  readonly lerEmbalagensAtivas: (fazendaId: string) => Leitura<ReadonlyArray<EmbalagemAtiva>>;
  readonly lerFormulasVigentes: (fazendaId: string) => Leitura<ReadonlyArray<FormulaVigente>>;
  readonly lerCustosDosInsumos: (fazendaId: string) => Leitura<ReadonlyArray<CustoDoInsumo>>;
};

export type LoteDoRebanhoAtual = {
  readonly categoria: CategoriaAnimal;
  readonly cabecas: number;
  readonly suplementoId: string | null;
};

export type LeitorDoRebanhoAtual = {
  readonly lerCabecasPorCategoria: (fazendaId: string) => Leitura<ReadonlyArray<CabecasDaCategoria>>;
  readonly lerLotesAtivos: (fazendaId: string) => Leitura<ReadonlyArray<LoteDoRebanhoAtual>>;
};

export type RepositorioDoPan = {
  readonly ler: (fazendaId: string, ano: number) => Leitura<DocumentoDoPan | null>;
  readonly lerAnosComPan: (fazendaId: string) => Leitura<ReadonlyArray<number>>;
  readonly salvar: (fazendaId: string, ano: number, documento: DocumentoDoPan) => Leitura<DocumentoDoPan>;
};

export type LeitorDePadroesVigentes = {
  readonly lerVersaoVigente: (tipo: TipoDePadrao) => Leitura<number>;
};
