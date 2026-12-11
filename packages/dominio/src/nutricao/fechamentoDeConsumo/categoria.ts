import { GRAMAS_POR_QUILO } from '../quilos.ts';
import { custoDaCategoria, custosDoSuplemento, type CustoDaCategoria } from './custo.ts';
import { cabecasDaCategoria, categoriasDoLote } from './lote.ts';
import { toleranciaDaCategoria } from './tolerancia.ts';
import type { KgPorCategoria } from './distribuicao.ts';
import type {
  CategoriaDoFechamento,
  CategoriaDoFechamentoDeConsumo,
  EntradaDoFechamentoDeConsumo,
  LoteDoFechamento,
  LoteDoFechamentoDeConsumo,
} from './tipos.ts';

export type Alvo = { readonly alvo: number; readonly suplementoId: string | null };

const PORCENTAGEM = 100;
const FATOR_DE_ALERTA = 2;

export function cabecasPorCategoria(lotes: ReadonlyArray<LoteDoFechamento>): ReadonlyMap<string, number> {
  const cabecas = new Map<string, number>();
  for (const lote of lotes) {
    for (const linha of lote.composicao) {
      const categoria = linha.categoria;
      if (categoria === null || categoria.codigo === 'a_revisar') continue;
      cabecas.set(categoria.id, (cabecas.get(categoria.id) ?? 0) + linha.cabecas);
    }
  }
  return cabecas;
}

export function alvosDoPan(entrada: EntradaDoFechamentoDeConsumo, mes: number): ReadonlyMap<string, Alvo> {
  const alvos = new Map<string, Alvo>();
  for (const { mes: mesDaCelula, categoria, celula } of entrada.pan?.celulas ?? []) {
    if (mesDaCelula !== mes) continue;
    alvos.set(categoria, {
      alvo: celula.tipo === 'suplemento' ? celula.consumo : 0,
      suplementoId: celula.tipo === 'suplemento' ? celula.suplemento : null,
    });
  }
  return alvos;
}

function nomeDoSuplemento(nomes: ReadonlyMap<string, string>, suplementoId: string | null): string {
  if (suplementoId === null) return 'Sem suplemento';
  return nomes.get(suplementoId) ?? 'Suplemento';
}

function situacaoDaCategoria(real: number, alvo: number, tolerancia: number): 'ok' | 'warning' | 'danger' {
  if (alvo === 0) return 'ok';
  const variacao = Math.abs((real / alvo - 1) * PORCENTAGEM);
  if (variacao <= tolerancia) return 'ok';
  return variacao <= tolerancia * FATOR_DE_ALERTA ? 'warning' : 'danger';
}

function lotesDaCategoria({
  categoria,
  entrada,
  quilos,
  dias,
  alvo,
}: {
  readonly categoria: CategoriaDoFechamento;
  readonly entrada: EntradaDoFechamentoDeConsumo;
  readonly quilos: KgPorCategoria | undefined;
  readonly dias: number;
  readonly alvo: number;
}): ReadonlyArray<LoteDoFechamentoDeConsumo> {
  return entrada.lotes.flatMap((lote) => {
    const cabecas = cabecasDaCategoria(lote, categoria.id);
    if (cabecas === 0) return [];
    const kg = quilos?.porLote.get(lote.id) ?? 0;
    return [
      {
        id: lote.codigo,
        nome: lote.nome,
        cabecas,
        cocho: lote.cochos.length === 0 ? 'sem cocho' : 'cocho do lote',
        realGramas: Math.round((kg / cabecas / dias) * GRAMAS_POR_QUILO),
        alvoGramas: alvo,
      },
    ];
  });
}

function categoriaOuPadrao(entrada: EntradaDoFechamentoDeConsumo, id: string): CategoriaDoFechamento {
  return (
    entrada.lotes.flatMap(categoriasDoLote).find((candidata) => candidata.id === id) ?? {
      id,
      codigo: id,
      nome: 'Categoria',
    }
  );
}

type PedidoDeCategoria = {
  readonly entrada: EntradaDoFechamentoDeConsumo;
  readonly id: string;
  readonly total: number;
  readonly alvos: ReadonlyMap<string, Alvo>;
  readonly quilos: ReadonlyMap<string, KgPorCategoria>;
  readonly dias: number;
};

function custosDaCategoria({
  entrada,
  alvo,
  real,
}: {
  readonly entrada: EntradaDoFechamentoDeConsumo;
  readonly alvo: Alvo;
  readonly real: number;
}): CustoDaCategoria {
  return custoDaCategoria({
    real,
    alvo: alvo.alvo,
    custos: custosDoSuplemento(entrada.custos, alvo.suplementoId),
  });
}

function montarCategoria({
  entrada,
  categoria,
  alvo,
  real,
  tolerancia,
  custos,
}: {
  readonly entrada: EntradaDoFechamentoDeConsumo;
  readonly categoria: CategoriaDoFechamento;
  readonly alvo: Alvo;
  readonly real: number;
  readonly tolerancia: number;
  readonly custos: CustoDaCategoria;
}): CategoriaDoFechamentoDeConsumo {
  const nome = nomeDoSuplemento(entrada.nomesDeSuplemento, alvo.suplementoId);
  return {
    id: categoria.codigo,
    nome: categoria.nome,
    suplemento: nome,
    cabecas: 0,
    alvoGramas: alvo.alvo,
    realGramas: Math.round(real),
    toleranciaPct: tolerancia,
    ...custos,
    situacao: situacaoDaCategoria(real, alvo.alvo, tolerancia),
    lotes: [],
  };
}

function toleranciaDoAlvo(
  entrada: PedidoDeCategoria['entrada'],
  alvo: { readonly alvo: number; readonly suplementoId: string | null },
): number {
  return toleranciaDaCategoria({
    alvo: alvo.alvo,
    nomeDoSuplemento: nomeDoSuplemento(entrada.nomesDeSuplemento, alvo.suplementoId),
    faixas: entrada.faixasDeTolerancia,
    toleranciaPadraoPct: entrada.toleranciaPadraoPct,
  });
}

export function categoriaDoFechamento({
  entrada,
  id,
  total,
  alvos,
  quilos,
  dias,
}: PedidoDeCategoria): CategoriaDoFechamentoDeConsumo {
  const categoria = categoriaOuPadrao(entrada, id);
  const alvo = alvos.get(categoria.codigo) ?? { alvo: 0, suplementoId: null };
  const kg = quilos.get(id)?.total ?? 0;
  const real = total === 0 ? 0 : (kg / total / dias) * GRAMAS_POR_QUILO;
  const tolerancia = toleranciaDoAlvo(entrada, alvo);
  return {
    ...montarCategoria({
      entrada,
      categoria,
      alvo,
      real,
      tolerancia,
      custos: custosDaCategoria({ entrada, alvo, real }),
    }),
    cabecas: total,
    lotes: lotesDaCategoria({ categoria, entrada, quilos: quilos.get(id), dias, alvo: alvo.alvo }),
  };
}
