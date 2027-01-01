import type { Resultado } from '../compartilhado/resultado.ts';
import { falha, sucesso } from '../compartilhado/resultado.ts';
import { GRAMAS_POR_QUILO } from './quilos.ts';
import { somaDaFormulaConfere } from './somaDaFormula.ts';

export const TIPOS_DE_SUPLEMENTO = ['mineral', 'proteinado', 'energetico', 'racao'] as const;

export const MOTIVOS_DA_VERSAO_DA_FORMULA = ['manual', 'ajuste_fechamento', 'importacao'] as const;

export const CONSUMO_MINIMO_DA_REFERENCIA = 1;
export const CONSUMO_MAXIMO_DA_REFERENCIA = 5000;

const INCLUSAO_MAXIMA = 1;

export const TIPOS_DE_INSUMO_DA_FORMULA = ['nucleo', 'ingrediente', 'dieta'] as const;

export function insumoEntraNaFormula(tipo: string): boolean {
  return TIPOS_DE_INSUMO_DA_FORMULA.some((permitido) => permitido === tipo);
}

export type TipoDeSuplemento = (typeof TIPOS_DE_SUPLEMENTO)[number];

export type MotivoDaVersaoDaFormula = (typeof MOTIVOS_DA_VERSAO_DA_FORMULA)[number];

export type SuplementoInformado = {
  readonly nome: string;
  readonly tipo: string;
  readonly consumoReferenciaGramas: number;
};

export type SuplementoValidado = {
  readonly nome: string;
  readonly tipo: TipoDeSuplemento;
  readonly consumoReferenciaGramas: number;
};

export type IngredienteDaVersaoDaFormula = {
  readonly insumoFazendaId: string;
  readonly inclusao: number;
};

export type VersaoDaFormulaDaFazenda = {
  readonly numero: number;
  readonly motivo: MotivoDaVersaoDaFormula;
  readonly ingredientes: ReadonlyArray<IngredienteDaVersaoDaFormula>;
};

export type ErroDaFormulaDaFazenda =
  | { readonly codigo: 'nome_do_suplemento_vazio' }
  | { readonly codigo: 'tipo_de_suplemento_invalido'; readonly informado: string }
  | {
      readonly codigo: 'consumo_de_referencia_invalido';
      readonly informado: number;
    }
  | { readonly codigo: 'formula_sem_ingredientes' }
  | { readonly codigo: 'inclusao_fora_da_faixa'; readonly insumoFazendaId: string; readonly informado: number }
  | { readonly codigo: 'insumo_repetido'; readonly insumoFazendaId: string }
  | { readonly codigo: 'inclusao_da_formula_nao_soma_um'; readonly soma: number }
  | { readonly codigo: 'insumo_desconhecido'; readonly nome: string }
  | { readonly codigo: 'suplemento_usado_em_pan_publicado' }
  | { readonly codigo: 'versao_fora_de_ordem'; readonly esperada: number; readonly informada: number };

function ehTipoDeSuplemento(informado: string): informado is TipoDeSuplemento {
  return TIPOS_DE_SUPLEMENTO.some((tipo) => tipo === informado);
}

export function validarSuplemento(
  informado: SuplementoInformado,
): Resultado<SuplementoValidado, ErroDaFormulaDaFazenda> {
  if (informado.nome.trim() === '') return falha({ codigo: 'nome_do_suplemento_vazio' });
  if (!ehTipoDeSuplemento(informado.tipo)) {
    return falha({ codigo: 'tipo_de_suplemento_invalido', informado: informado.tipo });
  }
  const consumo = informado.consumoReferenciaGramas;
  if (!Number.isInteger(consumo) || consumo < CONSUMO_MINIMO_DA_REFERENCIA || consumo > CONSUMO_MAXIMO_DA_REFERENCIA) {
    return falha({ codigo: 'consumo_de_referencia_invalido', informado: consumo });
  }
  return sucesso({ nome: informado.nome.trim(), tipo: informado.tipo, consumoReferenciaGramas: consumo });
}

function erroDoIngrediente(ingrediente: IngredienteDaVersaoDaFormula): ErroDaFormulaDaFazenda | null {
  const { insumoFazendaId, inclusao } = ingrediente;
  const foraDaFaixa = !Number.isFinite(inclusao) || inclusao <= 0 || inclusao > INCLUSAO_MAXIMA;
  return foraDaFaixa ? { codigo: 'inclusao_fora_da_faixa', insumoFazendaId, informado: inclusao } : null;
}

function erroDaRepeticao(ingredientes: ReadonlyArray<IngredienteDaVersaoDaFormula>): ErroDaFormulaDaFazenda | null {
  const vistos = new Set<string>();
  for (const { insumoFazendaId } of ingredientes) {
    if (vistos.has(insumoFazendaId)) return { codigo: 'insumo_repetido', insumoFazendaId };
    vistos.add(insumoFazendaId);
  }
  return null;
}

export function validarIngredientes(
  ingredientes: ReadonlyArray<IngredienteDaVersaoDaFormula>,
): Resultado<ReadonlyArray<IngredienteDaVersaoDaFormula>, ErroDaFormulaDaFazenda> {
  if (ingredientes.length === 0) return falha({ codigo: 'formula_sem_ingredientes' });
  for (const ingrediente of ingredientes) {
    const erro = erroDoIngrediente(ingrediente);
    if (erro !== null) return falha(erro);
  }
  const repetido = erroDaRepeticao(ingredientes);
  if (repetido !== null) return falha(repetido);
  const inclusoes = ingredientes.map(({ inclusao }) => inclusao);
  if (!somaDaFormulaConfere(inclusoes)) {
    const soma = inclusoes.reduce((total, inclusao) => total + inclusao, 0);
    return falha({ codigo: 'inclusao_da_formula_nao_soma_um', soma });
  }
  return sucesso(ingredientes);
}

export function proximaVersaoDaFormula(versoes: ReadonlyArray<{ readonly numero: number }>): number {
  return versoes.reduce((maior, { numero }) => Math.max(maior, numero), 0) + 1;
}

export function criarVersaoDaFormula({
  versoes,
  ingredientes,
  motivo,
}: {
  readonly versoes: ReadonlyArray<{ readonly numero: number }>;
  readonly ingredientes: ReadonlyArray<IngredienteDaVersaoDaFormula>;
  readonly motivo: MotivoDaVersaoDaFormula;
}): Resultado<VersaoDaFormulaDaFazenda, ErroDaFormulaDaFazenda> {
  const validados = validarIngredientes(ingredientes);
  if (!validados.ok) return validados;
  return sucesso({ numero: proximaVersaoDaFormula(versoes), motivo, ingredientes: validados.valor });
}

export function conferirVersaoEsperada(
  versoes: ReadonlyArray<{ readonly numero: number }>,
  esperada: number,
): Resultado<number, ErroDaFormulaDaFazenda> {
  const proxima = proximaVersaoDaFormula(versoes);
  return esperada === proxima
    ? sucesso(proxima)
    : falha({ codigo: 'versao_fora_de_ordem', esperada: proxima, informada: esperada });
}

export function podeExcluirSuplemento(usadoEmPanPublicado: 'sim' | 'nao'): Resultado<'exclui', ErroDaFormulaDaFazenda> {
  return usadoEmPanPublicado === 'sim' ? falha({ codigo: 'suplemento_usado_em_pan_publicado' }) : sucesso('exclui');
}

export type IngredienteSugerido = { readonly nome: string; readonly paraKgPorT: number };

const CASAS_DA_INCLUSAO = 6;

function arredondarInclusao(inclusao: number): number {
  return Number(inclusao.toFixed(CASAS_DA_INCLUSAO));
}

function ajustarArredondamento(
  ingredientes: ReadonlyArray<IngredienteDaVersaoDaFormula>,
): ReadonlyArray<IngredienteDaVersaoDaFormula> {
  const arredondados = ingredientes.map((ingrediente) => ({
    ...ingrediente,
    inclusao: arredondarInclusao(ingrediente.inclusao),
  }));
  const primeiro = arredondados[0];
  if (primeiro === undefined) return [];
  const soma = arredondados.reduce((total, { inclusao }) => total + inclusao, 0);
  return arredondados.map((ingrediente, indice) =>
    indice === 0 ? { ...ingrediente, inclusao: arredondarInclusao(ingrediente.inclusao + (1 - soma)) } : ingrediente,
  );
}

export function ingredientesDaSugestao(
  sugestao: ReadonlyArray<IngredienteSugerido>,
  insumoPorNome: ReadonlyMap<string, string>,
): Resultado<ReadonlyArray<IngredienteDaVersaoDaFormula>, ErroDaFormulaDaFazenda> {
  const semInsumo = sugestao.find(({ nome }) => insumoPorNome.get(nome) === undefined);
  if (semInsumo !== undefined) return falha({ codigo: 'insumo_desconhecido', nome: semInsumo.nome });
  const fracionados = sugestao.map(({ nome, paraKgPorT }) => ({
    insumoFazendaId: insumoPorNome.get(nome) ?? '',
    inclusao: paraKgPorT / GRAMAS_POR_QUILO,
  }));
  return validarIngredientes(ajustarArredondamento(fracionados));
}
