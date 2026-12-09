import { alvosDoPan, cabecasPorCategoria, categoriaDoFechamento } from './categoria.ts';
import { distribuirDosEventos } from './distribuicao.ts';
import { sugestaoDoAjuste } from './sugestao.ts';
import type { EntradaDoFechamentoDeConsumo, FechamentoDeConsumo } from './tipos.ts';

export type {
  CategoriaDoFechamento,
  CategoriaDoFechamentoDeConsumo,
  EntradaDoFechamentoDeConsumo,
  FechamentoDeConsumo,
  FormulaDoFechamento,
  IngredienteDaFormulaDoFechamento,
  LoteDoFechamento,
  LoteDoFechamentoDeConsumo,
  SugestaoDeAjusteDoConsumo,
  VersaoDaFormulaDoFechamento,
} from './tipos.ts';

export function calcularFechamentoDeConsumo(entrada: EntradaDoFechamentoDeConsumo): FechamentoDeConsumo {
  const cabecas = cabecasPorCategoria(entrada.lotes);
  const alvos = alvosDoPan(entrada, entrada.mes);
  const quilos = distribuirDosEventos(entrada);
  const categorias = [...cabecas.entries()].map(([id, total]) =>
    categoriaDoFechamento({ entrada, id, total, alvos, quilos, dias: entrada.dias }),
  );
  const suplementoPorCategoria = new Map<string, string | null>(
    categorias.map((categoria) => [categoria.id, alvos.get(categoria.id)?.suplementoId ?? null]),
  );
  const distribuidoKg = [...quilos.values()].reduce((total, categoria) => total + categoria.total, 0);
  const situacaoDoTotal = categorias.some((categoria) => categoria.situacao === 'danger')
    ? 'danger'
    : categorias.some((categoria) => categoria.situacao === 'warning')
      ? 'warning'
      : 'ok';
  return {
    distribuidoKg,
    podeVerReais: categorias.some((categoria) => categoria.custoPlanejadoCabDia > 0) ? 'sim' : 'nao',
    situacaoDoTotal,
    categorias,
    sugestao: sugestaoDoAjuste(entrada.formulas, categorias, suplementoPorCategoria),
  };
}
