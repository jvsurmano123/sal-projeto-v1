import type { CategoriaDoFechamentoDaTelaDeNutricao, SugestaoDeAjusteDaTelaDeNutricao } from '@central/aplicacao';
import type { LinhaDaFormulaDaPagina } from './formulas.ts';

const GRAMAS_POR_QUILO = 1000;

export function sugestaoDoAjuste(
  formulas: ReadonlyArray<LinhaDaFormulaDaPagina>,
  categorias: ReadonlyArray<CategoriaDoFechamentoDaTelaDeNutricao>,
  suplementoPorCategoria: ReadonlyMap<string, string | null>,
): SugestaoDeAjusteDaTelaDeNutricao | null {
  const fora = categorias
    .filter((categoria) => categoria.situacao !== 'ok' && categoria.realGramas > 0 && categoria.alvoGramas > 0)
    .sort((a, b) => a.realGramas / a.alvoGramas - b.realGramas / b.alvoGramas)[0];
  if (fora === undefined) return null;
  const suplementoId = suplementoPorCategoria.get(fora.id) ?? null;
  const formula = formulas.find((candidata) => candidata.suplemento_id === suplementoId);
  const versao = [...(formula?.formula_versao ?? [])].sort((a, b) => b.numero - a.numero)[0];
  const nucleo = versao?.formula_ingrediente.find(
    (ingrediente) => ingrediente.insumo_fazenda?.insumo_catalogo_id !== null,
  );
  if (versao === undefined || nucleo === undefined) return null;
  const razao = fora.alvoGramas / fora.realGramas;
  const inclusaoNucleo = Math.min(1, nucleo.inclusao * razao);
  const restante = 1 - inclusaoNucleo;
  const demais =
    versao.formula_ingrediente.reduce((total, ingrediente) => total + ingrediente.inclusao, 0) - nucleo.inclusao;
  return {
    categoriaId: fora.id,
    suplemento: fora.suplemento,
    nucleoGramasPorCabeca: Math.round(fora.alvoGramas),
    nucleoDePct: Math.round(nucleo.inclusao * 100),
    nucleoParaPct: Math.round(inclusaoNucleo * 100),
    versaoNova: versao.numero + 1,
    ingredientes: versao.formula_ingrediente.map((ingrediente) => {
      const novo =
        ingrediente === nucleo
          ? inclusaoNucleo
          : demais === 0
            ? ingrediente.inclusao
            : (ingrediente.inclusao / demais) * restante;
      return {
        nome: ingrediente.insumo_fazenda?.nome ?? 'Insumo',
        deKgPorT: Math.round(ingrediente.inclusao * GRAMAS_POR_QUILO),
        paraKgPorT: Math.round(novo * GRAMAS_POR_QUILO),
      };
    }),
  };
}
