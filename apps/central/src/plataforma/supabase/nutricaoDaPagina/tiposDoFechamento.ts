import type { PanPublicado } from './pan.ts';
import type { LinhaDaFormulaDaPagina } from './formulas.ts';

export type LinhaDoLoteDoFechamento = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly lote_composicao: ReadonlyArray<{
    readonly cabecas: number;
    readonly categoria_id: string;
    readonly categoria_animal: { readonly id: string; readonly codigo: string; readonly nome: string } | null;
  }>;
  readonly lote_cocho: ReadonlyArray<{
    readonly cocho_id: string;
    readonly suplemento_id: string;
    readonly categorias_atendidas: ReadonlyArray<string>;
  }>;
};

export type LinhaDaDistribuicao = {
  readonly id: string;
  readonly dia_fato: string;
  readonly registrado_em: string;
  readonly sincronizado_em: string;
  readonly situacao: string;
  readonly payload: unknown;
};

export type LinhaDaVersaoDoFechamento = {
  readonly numero: number;
  readonly estado: string;
  readonly vigente_desde: string | null;
  readonly publicado_em: string | null;
  readonly criado_em: string;
};

export type PessoaDaFazenda = { readonly usuario_id: string; readonly nome: string; readonly papel: string };

export type Categoria = { readonly id: string; readonly codigo: string; readonly nome: string };

export type MesDoFechamento = { readonly ano: number; readonly mes: number };

export type EntradaDoFechamento = {
  readonly pan: PanPublicado | null;
  readonly lotes: ReadonlyArray<LinhaDoLoteDoFechamento>;
  readonly eventos: ReadonlyArray<LinhaDaDistribuicao>;
  readonly pessoas: ReadonlyArray<PessoaDaFazenda>;
  readonly versoes: ReadonlyArray<LinhaDaVersaoDoFechamento>;
  readonly formulas: ReadonlyArray<LinhaDaFormulaDaPagina>;
  readonly custos: ReadonlyArray<{
    readonly suplementoId: string;
    readonly porKgPago: number | null;
    readonly porKgDaTabela: number | null;
  }>;
  readonly nomesDeSuplemento: ReadonlyMap<string, string>;
  readonly hoje: string;
  readonly pesoDoSacoPadrao: number;
  readonly mesEscolhido: MesDoFechamento;
  readonly mesesDaFita: ReadonlyArray<MesDoFechamento>;
  readonly mesesFechados: ReadonlyArray<MesDoFechamento>;
};
