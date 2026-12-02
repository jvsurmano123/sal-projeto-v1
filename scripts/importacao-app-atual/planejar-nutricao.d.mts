import type { LigacaoDeId } from './planejar-estrutura.mjs';
import type { CategoriaDoPadrao } from './planejar-lotes.mjs';

export type TipoDeSuplemento = 'mineral' | 'proteinado' | 'energetico' | 'racao';

export type SuplementoDeOrigem = {
  id: string;
  fazendaOrigemId: string | null;
  nome: string;
  consumoGDia: number | string | null;
  criadoEm: string;
};

export type InsumoDeOrigem = {
  id: string;
  fazendaOrigemId: string | null;
  nome: string;
  custoUnitario: number | string | null;
  criadoEm: string;
};

export type LinhaDeFormulaDeOrigem = {
  id: string;
  suplementoOrigemId: string | null;
  insumoOrigemId: string | null;
  inclusaoPct: number | string | null;
};

export type EntradaDaNutricao = {
  origem: {
    fazendas: { id: string; pesoDoSacoKg: number | string | null }[];
    suplementos: SuplementoDeOrigem[];
    insumos: InsumoDeOrigem[];
    formulas: LinhaDeFormulaDeOrigem[];
    lotes: { id: string; fazendaOrigemId: string | null; suplementoOrigemId: string | null; categoriaCodigo: string | null }[];
  };
  destino: {
    ligacoes: LigacaoDeId[];
    categorias: Record<string, CategoriaDoPadrao>;
    fusoPorFazenda: Record<string, string>;
    nomesDeSuplemento: Record<string, string[]>;
    nomesDeInsumo: Record<string, string[]>;
    lotesComSuplementoAtual: string[];
  };
  autorId: string;
  gerarId: (chave: string) => string;
};

export type PlanoDaNutricao = {
  suplementos: {
    id: string;
    fazendaId: string;
    nome: string;
    tipo: TipoDeSuplemento | null;
    consumoReferenciaG: number | null;
  }[];
  embalagens: { id: string; fazendaId: string; suplementoId: string; nome: string; pesoKg: number }[];
  insumos: { id: string; fazendaId: string; nome: string; custoKg: number | null }[];
  formulas: { id: string; fazendaId: string; suplementoId: string }[];
  versoesDeFormula: { id: string; fazendaId: string; formulaId: string; vigenteDesde: string; autorId: string }[];
  ingredientesDaFormula: { id: string; fazendaId: string; formulaVersaoId: string; insumoId: string; inclusao: number }[];
  suplementosAtuaisDeLote: {
    id: string;
    fazendaId: string;
    loteOrigemId: string;
    loteId: string | null;
    categoriaCodigo: string | null;
    suplementoId: string;
  }[];
  dePara: LigacaoDeId[];
  foraDaImportacao: {
    suplementosSemFazendaOuNome: number;
    insumosSemFazendaOuNome: number;
    inclusoesForaDaFormula: number;
  };
};

export function tipoDoSuplemento(nome: string | null): TipoDeSuplemento | null;
export function consumoDeReferencia(consumoGDia: number | string | null): number | null;
export function custoPorKg(custoPorTonelada: number | string | null): number | null;
export function pesoDoSaco(bagWeightKg: number | string | null): number | null;
export function inclusaoDaFormula(inclusaoPct: number | string | null): number | null;
export function nomeDaEmbalagem(pesoKg: number): string;
export function nomeLivre(nome: string, usados: Set<string>): string;
export function planejarImportacaoDaNutricao(entrada: EntradaDaNutricao): PlanoDaNutricao;
