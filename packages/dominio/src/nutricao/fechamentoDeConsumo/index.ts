import { alvosDoPan, cabecasPorCategoria, categoriaDoFechamento } from './categoria.ts';
import { distribuirDosEventos } from './distribuicao.ts';
import { origemDoCustoDoTotal as origemDoTotal } from './custo.ts';
import { sugestaoDoAjuste } from './sugestao.ts';
import type { EntradaDoFechamentoDeConsumo, FechamentoDeConsumo } from './tipos.ts';

export type {
  CategoriaDoFechamento,
  CategoriaDoFechamentoDeConsumo,
  CustoDoSuplementoNoFechamento,
  EntradaDoFechamentoDeConsumo,
  FaixaDeToleranciaDoPadrao,
  FechamentoDeConsumo,
  FormulaDoFechamento,
  IngredienteDaFormulaDoFechamento,
  LoteDoFechamento,
  LoteDoFechamentoDeConsumo,
  OrigemDoCustoNoFechamento,
  SugestaoDeAjusteDoConsumo,
  VersaoDaFormulaDoFechamento,
} from './tipos.ts';

function situacaoDoTotal(categorias: FechamentoDeConsumo['categorias']): FechamentoDeConsumo['situacaoDoTotal'] {
  if (categorias.some((categoria) => categoria.situacao === 'danger')) return 'danger';
  if (categorias.some((categoria) => categoria.situacao === 'warning')) return 'warning';
  return 'ok';
}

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
  return {
    distribuidoKg,
    podeVerReais: categorias.some((categoria) => categoria.custoPlanejadoCabDia > 0) ? 'sim' : 'nao',
    situacaoDoTotal: situacaoDoTotal(categorias),
    origemDoCustoDoTotal: origemDoTotal(categorias),
    completo: entrada.distribuicaoPendente ? 'nao' : 'sim',
    categorias,
    sugestao: sugestaoDoAjuste(entrada.formulas, categorias, suplementoPorCategoria),
  };
}
