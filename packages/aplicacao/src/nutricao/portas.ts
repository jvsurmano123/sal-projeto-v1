import type {
  CabecasDaCategoria,
  CategoriaAnimal,
  CustoPorKg,
  DocumentoDoPan,
  Fracao,
  GramasPorCabecaDia,
  PesoDoSaco,
  Resultado,
  TipoDePadrao,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { Leitura } from '../compartilhado/portas.ts';
import { REVISAO_DE_DOCUMENTO_NOVO, type RascunhoDesatualizado } from '../documento-versionado/portas.ts';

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

export type PanGuardado = DocumentoDoPan & { readonly revisao: number };

export type { RascunhoDesatualizado } from '../documento-versionado/portas.ts';

export const REVISAO_DE_PAN_NOVO = REVISAO_DE_DOCUMENTO_NOVO;

export type RepositorioDoPan = {
  readonly ler: (fazendaId: string, ano: number) => Leitura<PanGuardado | null>;
  readonly lerAnosComPan: (fazendaId: string) => Leitura<ReadonlyArray<number>>;
  readonly salvar: (
    fazendaId: string,
    ano: number,
    gravacao: { readonly documento: DocumentoDoPan; readonly revisaoEsperada: number },
  ) => Promise<Resultado<PanGuardado, FalhaDeConexao | RascunhoDesatualizado>>;
};

export type LeitorDePadroesVigentes = {
  readonly lerVersaoVigente: (tipo: TipoDePadrao) => Leitura<number>;
};
