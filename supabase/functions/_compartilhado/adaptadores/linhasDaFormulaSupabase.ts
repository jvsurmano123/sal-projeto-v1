import type { FormulaLida, VersaoDaFormulaLida } from '@central/aplicacao';
import type { TipoDeSuplemento } from '@central/dominio';
import { z } from 'zod';

export const COLUNAS_DA_FORMULA = `suplemento_id, suplemento:suplemento_id (id, nome, tipo, consumo_referencia_g),
  formula_versao (id, numero, vigente_desde, motivo,
    formula_ingrediente (inclusao, insumo_fazenda (id, nome)))`;

const esquemaDoSuplemento = z.object({
  id: z.string(),
  nome: z.string(),
  tipo: z.string(),
  consumo_referencia_g: z.number(),
});

const esquemaDoInsumo = z.object({ id: z.string(), nome: z.string() });

const esquemaDoEstado = z.object({ estado: z.string() });

const esquemaDoLote = z.object({ id: z.string() });

const esquemaDoIngrediente = z.object({
  inclusao: z.number(),
  insumo_fazenda: z.union([esquemaDoInsumo, z.array(esquemaDoInsumo), z.null()]),
});

const esquemaDaVersao = z.object({
  id: z.string(),
  numero: z.number(),
  vigente_desde: z.string(),
  motivo: z.string(),
  formula_ingrediente: z.array(esquemaDoIngrediente),
});

export const linhaDaFormula = z.object({
  suplemento_id: z.string(),
  suplemento: z.union([esquemaDoSuplemento, z.array(esquemaDoSuplemento), z.null()]),
  formula_versao: z.array(esquemaDaVersao),
});

export const linhaDoPan = z.object({
  suplemento_id: z.string(),
  documento_versao: z.union([esquemaDoEstado, z.array(esquemaDoEstado), z.null()]),
});

export const linhaDoLote = z.object({
  suplemento_id: z.string(),
  lote: z.union([esquemaDoLote, z.array(esquemaDoLote), z.null()]),
});

export const respostaDaGravacao = z.object({ suplemento_id: z.string(), versao: z.number() });

type LinhaDaFormula = z.infer<typeof linhaDaFormula>;

type SuplementoDaLinha = z.infer<typeof esquemaDoSuplemento>;
type InsumoDaLinha = z.infer<typeof esquemaDoInsumo>;
type IngredienteDaLinha = z.infer<typeof esquemaDoIngrediente>;
type VersaoDaLinha = z.infer<typeof esquemaDaVersao>;
type EstadoDaLinha = z.infer<typeof esquemaDoEstado>;
type LoteDaLinha = z.infer<typeof esquemaDoLote>;
type IngredienteLido = VersaoDaFormulaLida['ingredientes'][number];

const TIPOS_DE_SUPLEMENTO: ReadonlyArray<TipoDeSuplemento> = ['mineral', 'proteinado', 'energetico', 'racao'];

function ehTipoDeSuplemento(valor: string): valor is TipoDeSuplemento {
  return TIPOS_DE_SUPLEMENTO.some((tipo) => tipo === valor);
}

export function linhasDaResposta(resposta: unknown): ReadonlyArray<unknown> {
  const linhas: ReadonlyArray<unknown> = Array.isArray(resposta) ? resposta : [];
  return linhas;
}

function primeiroSuplemento(valor: LinhaDaFormula['suplemento']): SuplementoDaLinha | null {
  if (valor === null) return null;
  if (!Array.isArray(valor)) return valor;
  const lista: ReadonlyArray<SuplementoDaLinha> = valor;
  return lista[0] ?? null;
}

function primeiroInsumo(valor: IngredienteDaLinha['insumo_fazenda']): InsumoDaLinha | null {
  if (valor === null) return null;
  if (!Array.isArray(valor)) return valor;
  const lista: ReadonlyArray<InsumoDaLinha> = valor;
  return lista[0] ?? null;
}

function primeiroEstado(valor: z.infer<typeof linhaDoPan>['documento_versao']): EstadoDaLinha | null {
  if (valor === null) return null;
  if (!Array.isArray(valor)) return valor;
  const lista: ReadonlyArray<EstadoDaLinha> = valor;
  return lista[0] ?? null;
}

function primeiroLote(valor: z.infer<typeof linhaDoLote>['lote']): LoteDaLinha | null {
  if (valor === null) return null;
  if (!Array.isArray(valor)) return valor;
  const lista: ReadonlyArray<LoteDaLinha> = valor;
  return lista[0] ?? null;
}

function ingredienteDaLido(linha: IngredienteDaLinha): IngredienteLido | undefined {
  const insumo = primeiroInsumo(linha.insumo_fazenda);
  return insumo === null ? undefined : { insumoFazendaId: insumo.id, nome: insumo.nome, inclusao: linha.inclusao };
}

function versaoDaLida(linha: VersaoDaLinha): VersaoDaFormulaLida {
  const ingredientes: IngredienteLido[] = [];
  for (const ingrediente of linha.formula_ingrediente) {
    const lido = ingredienteDaLido(ingrediente);
    if (lido !== undefined) ingredientes.push(lido);
  }
  return { numero: linha.numero, vigenteDesde: linha.vigente_desde, motivo: linha.motivo, ingredientes };
}

export function formulaDaLida(
  linha: LinhaDaFormula,
  lotes: ReadonlyArray<string>,
  usadoEmPanPublicado: 'sim' | 'nao',
): FormulaLida | undefined {
  const suplemento = primeiroSuplemento(linha.suplemento);
  if (suplemento === null) return undefined;
  const tipo = suplemento.tipo;
  if (!ehTipoDeSuplemento(tipo)) return undefined;
  return {
    suplementoId: linha.suplemento_id,
    nome: suplemento.nome,
    tipo,
    consumoReferenciaGramas: suplemento.consumo_referencia_g,
    usadoEmPanPublicado,
    versoes: [...linha.formula_versao].sort((a, b) => a.numero - b.numero).map(versaoDaLida),
    lotes,
  };
}

export function suplementosComPanPublicado(resposta: unknown): ReadonlySet<string> {
  const publicados = new Set<string>();
  for (const bruta of linhasDaResposta(resposta)) {
    const linha = linhaDoPan.safeParse(bruta);
    if (!linha.success) continue;
    if (primeiroEstado(linha.data.documento_versao)?.estado === 'publicada') publicados.add(linha.data.suplemento_id);
  }
  return publicados;
}

export function lotesPorSuplemento(resposta: unknown): ReadonlyMap<string, ReadonlyArray<string>> {
  const porSuplemento = new Map<string, ReadonlyArray<string>>();
  for (const bruta of linhasDaResposta(resposta)) {
    const linha = linhaDoLote.safeParse(bruta);
    if (!linha.success) continue;
    const lote = primeiroLote(linha.data.lote);
    if (lote === null) continue;
    porSuplemento.set(linha.data.suplemento_id, [...(porSuplemento.get(linha.data.suplemento_id) ?? []), lote.id]);
  }
  return porSuplemento;
}
