import type { PrecoDoClienteDaTelaDeEstoque } from '@central/aplicacao';
import { necessidadeDoPan } from '@central/dominio';
import type { CabecasDoAno, FormulasVigentes, ItemDoPanProjetado } from './fontesDaProjecaoDeInsumos.ts';
import type { LinhaDoInsumo, LinhaDoSaldo, LinhaDoSuplementoDoPan } from './linhasDaProjecaoDeInsumos.ts';

const QUILOS_POR_TONELADA = 1000;
const SEM_CADASTRO = 'insumo sem cadastro';

export type CadastroDosInsumos = {
  readonly insumos: ReadonlyArray<LinhaDoInsumo>;
  readonly suplementos: ReadonlyArray<LinhaDoSuplementoDoPan>;
  readonly saldos: ReadonlyArray<LinhaDoSaldo>;
  readonly precos: ReadonlyArray<PrecoDoClienteDaTelaDeEstoque>;
};

export type CategoriaDoCalculo = {
  readonly categoria: string;
  readonly cabecas: number;
  readonly gramasPorCabecaDia: number;
  readonly kg: number;
};

export type CalculoDoPan = {
  readonly ano: number;
  readonly itens: ReadonlyArray<ItemDoPanProjetado>;
  readonly cabecas: CabecasDoAno;
  readonly formulas: FormulasVigentes;
  readonly nomes: ReadonlyMap<string, string>;
};

export function nomeDoInsumo(cadastro: CadastroDosInsumos, id: string): string {
  const insumo = cadastro.insumos.find((linha) => linha.id === id);
  if (insumo !== undefined) return insumo.nome;
  return cadastro.suplementos.find((linha) => linha.suplemento_id === id)?.suplemento?.nome ?? SEM_CADASTRO;
}

export function prazosDoInsumo(cadastro: CadastroDosInsumos, id: string) {
  const insumo = cadastro.insumos.find((linha) => linha.id === id);
  return {
    estoqueSegurancaKg: insumo?.estoque_seguranca_kg ?? 0,
    prazoEntregaDias: insumo?.prazo_entrega_dias ?? 0,
  };
}

function saldoDoSuplemento(cadastro: CadastroDosInsumos, linhas: ReadonlyArray<LinhaDoSaldo>, id: string) {
  const peso = cadastro.suplementos.find((linha) => linha.suplemento_id === id)?.peso_saco_kg ?? null;
  if (peso === null) return null;
  return linhas.reduce((soma, linha) => soma + (linha.sacos ?? 0) * peso, 0);
}

export function saldoDoInsumo(cadastro: CadastroDosInsumos, id: string): number | null {
  const doInsumo = cadastro.saldos.filter((linha) => linha.insumo_fazenda_id === id);
  if (doInsumo.length > 0) return doInsumo.reduce((soma, linha) => soma + (linha.quilos ?? 0), 0);
  const doSuplemento = cadastro.saldos.filter((linha) => linha.suplemento_id === id);
  return doSuplemento.length > 0 ? saldoDoSuplemento(cadastro, doSuplemento, id) : null;
}

export function precoPorKgDoInsumo(cadastro: CadastroDosInsumos, id: string): number | null {
  const preco = cadastro.precos.find((linha) => linha.id === id);
  if (preco === undefined) return null;
  if (preco.unidade === 'kg') return preco.preco;
  return preco.unidade === 't' ? preco.preco / QUILOS_POR_TONELADA : null;
}

function inclusaoNoSuplemento(pan: CalculoDoPan, item: ItemDoPanProjetado, insumoId: string): number {
  const formula = pan.formulas[item.suplementoId];
  if (formula === undefined) return item.suplementoId === insumoId ? 1 : 0;
  return formula.find((ingrediente) => ingrediente.insumoId === insumoId)?.inclusao ?? 0;
}

function categoriaDoItem(pan: CalculoDoPan, item: ItemDoPanProjetado, insumoId: string): CategoriaDoCalculo[] {
  const doItem = necessidadeDoPan({ ano: pan.ano, itens: [item], cabecas: pan.cabecas, formulas: pan.formulas });
  const kg = doItem[insumoId]?.[item.mes] ?? 0;
  if (kg <= 0) return [];
  return [
    {
      categoria: pan.nomes.get(item.categoria) ?? item.categoria,
      cabecas: pan.cabecas[item.mes]?.[item.categoria] ?? 0,
      gramasPorCabecaDia: item.gramasPorCabecaDia * inclusaoNoSuplemento(pan, item, insumoId),
      kg,
    },
  ];
}

export function calculoDoInsumo(pan: CalculoDoPan, insumoId: string, desdeMes: number) {
  const meses = [...new Set(pan.itens.map((item) => item.mes))].filter((mes) => mes >= desdeMes).sort((a, b) => a - b);
  for (const mes of meses) {
    const categorias = pan.itens
      .filter((item) => item.mes === mes)
      .flatMap((item) => categoriaDoItem(pan, item, insumoId));
    if (categorias.length > 0) return { mes, categorias };
  }
  return null;
}
