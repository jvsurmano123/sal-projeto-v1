import { GRAMAS_POR_QUILO } from '../quilos.ts';
import type {
  CategoriaDoFechamentoDeConsumo,
  FormulaDoFechamento,
  IngredienteDaFormulaDoFechamento,
  SugestaoDeAjusteDoConsumo,
  VersaoDaFormulaDoFechamento,
} from './tipos.ts';

const PORCENTAGEM = 100;

function formulaDoSuplemento(
  formulas: ReadonlyArray<FormulaDoFechamento>,
  suplementoId: string | null,
): VersaoDaFormulaDoFechamento | null {
  return formulas.find((candidata) => candidata.suplementoId === suplementoId)?.versao ?? null;
}

function ingredientesDoAjuste({
  versao,
  nucleo,
  inclusaoNucleo,
  restante,
  demais,
}: {
  readonly versao: VersaoDaFormulaDoFechamento;
  readonly nucleo: IngredienteDaFormulaDoFechamento;
  readonly inclusaoNucleo: number;
  readonly restante: number;
  readonly demais: number;
}) {
  return versao.ingredientes.map((ingrediente) => {
    const novo =
      ingrediente === nucleo
        ? inclusaoNucleo
        : demais === 0
          ? ingrediente.inclusao
          : (ingrediente.inclusao / demais) * restante;
    return {
      nome: ingrediente.nome,
      deKgPorT: Math.round(ingrediente.inclusao * GRAMAS_POR_QUILO),
      paraKgPorT: Math.round(novo * GRAMAS_POR_QUILO),
    };
  });
}

export function sugestaoDoAjuste(
  formulas: ReadonlyArray<FormulaDoFechamento>,
  categorias: ReadonlyArray<CategoriaDoFechamentoDeConsumo>,
  suplementoPorCategoria: ReadonlyMap<string, string | null>,
): SugestaoDeAjusteDoConsumo | null {
  const fora = categorias
    .filter((categoria) => categoria.situacao !== 'ok' && categoria.realGramas > 0 && categoria.alvoGramas > 0)
    .sort((a, b) => a.realGramas / a.alvoGramas - b.realGramas / b.alvoGramas)[0];
  if (fora === undefined) return null;
  const versao = formulaDoSuplemento(formulas, suplementoPorCategoria.get(fora.id) ?? null);
  const nucleo = versao?.ingredientes.find((ingrediente) => ingrediente.doCatalogo);
  if (versao === null || nucleo === undefined) return null;
  const inclusaoNucleo = Math.min(1, nucleo.inclusao * (fora.alvoGramas / fora.realGramas));
  const restante = 1 - inclusaoNucleo;
  const demais = versao.ingredientes.reduce((total, ingrediente) => total + ingrediente.inclusao, 0) - nucleo.inclusao;
  return {
    categoriaId: fora.id,
    suplemento: fora.suplemento,
    nucleoGramasPorCabeca: Math.round(fora.alvoGramas),
    nucleoDePct: Math.round(nucleo.inclusao * PORCENTAGEM),
    nucleoParaPct: Math.round(inclusaoNucleo * PORCENTAGEM),
    versaoNova: versao.numero + 1,
    ingredientes: ingredientesDoAjuste({ versao, nucleo, inclusaoNucleo, restante, demais }),
  };
}
