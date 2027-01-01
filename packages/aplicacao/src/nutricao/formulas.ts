import type {
  ErroDaFormulaDaFazenda,
  IngredienteDaVersaoDaFormula,
  MotivoDaVersaoDaFormula,
  SuplementoValidado,
  TipoDeSuplemento,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';

export type VersaoDaFormulaLida = {
  readonly numero: number;
  readonly vigenteDesde: string;
  readonly motivo: string;
  readonly ingredientes: ReadonlyArray<{
    readonly insumoFazendaId: string;
    readonly nome: string;
    readonly inclusao: number;
  }>;
};

export type FormulaLida = {
  readonly suplementoId: string;
  readonly nome: string;
  readonly tipo: TipoDeSuplemento;
  readonly consumoReferenciaGramas: number;
  readonly usadoEmPanPublicado: 'sim' | 'nao';
  readonly versoes: ReadonlyArray<VersaoDaFormulaLida>;
  readonly lotes: ReadonlyArray<string>;
};

export type RequisicaoDeFormula = {
  readonly fazendaId: string;
  readonly suplemento: SuplementoValidado;
  readonly ingredientes: ReadonlyArray<IngredienteDaVersaoDaFormula>;
  readonly lotes: ReadonlyArray<string>;
  readonly versaoEsperada: number;
};

export type RequisicaoDeVersao = {
  readonly fazendaId: string;
  readonly suplementoId: string;
  readonly ingredientes: ReadonlyArray<IngredienteDaVersaoDaFormula>;
  readonly motivo: MotivoDaVersaoDaFormula;
  readonly versaoEsperada: number;
};

export type FormulaGravada = { readonly suplementoId: string; readonly versao: number };

export type ErroDaGravacaoDaFormula =
  | { readonly codigo: 'sem_permissao' }
  | { readonly codigo: 'versao_fora_de_ordem'; readonly esperada: number }
  | { readonly codigo: 'suplemento_usado_em_pan_publicado' }
  | { readonly codigo: 'suplemento_nao_encontrado'; readonly suplementoId: string }
  | { readonly codigo: 'insumo_fora_da_formula' }
  | { readonly codigo: 'falha_no_servidor' };

export type RepositorioDasFormulas = {
  readonly ler: (
    fazendaId: string,
  ) => Promise<
    | { readonly ok: true; readonly valor: ReadonlyArray<FormulaLida> }
    | { readonly ok: false; readonly erro: FalhaDeConexao }
  >;
  readonly criar: (
    requisicao: RequisicaoDeFormula,
  ) => Promise<
    | { readonly ok: true; readonly valor: FormulaGravada }
    | { readonly ok: false; readonly erro: ErroDaGravacaoDaFormula }
  >;
  readonly salvarVersao: (
    requisicao: RequisicaoDeVersao,
  ) => Promise<
    | { readonly ok: true; readonly valor: FormulaGravada }
    | { readonly ok: false; readonly erro: ErroDaGravacaoDaFormula }
  >;
  readonly escolherLotes: (
    requisicao: Pick<RequisicaoDeFormula, 'fazendaId' | 'lotes'> & { readonly suplementoId: string },
  ) => Promise<
    | { readonly ok: true; readonly valor: FormulaGravada }
    | { readonly ok: false; readonly erro: ErroDaGravacaoDaFormula }
  >;
  readonly excluir: (requisicao: {
    readonly fazendaId: string;
    readonly suplementoId: string;
  }) => Promise<{ readonly ok: true } | { readonly ok: false; readonly erro: ErroDaGravacaoDaFormula }>;
};

export type ErroDoComandoDaFormula =
  | ErroDaFormulaDaFazenda
  | { readonly codigo: 'sem_permissao' }
  | { readonly codigo: 'versao_fora_de_ordem'; readonly esperada: number }
  | { readonly codigo: 'suplemento_usado_em_pan_publicado' }
  | { readonly codigo: 'suplemento_nao_encontrado'; readonly suplementoId: string }
  | { readonly codigo: 'insumo_fora_da_formula' }
  | { readonly codigo: 'sem_lotes' }
  | { readonly codigo: 'falha_no_servidor' };
