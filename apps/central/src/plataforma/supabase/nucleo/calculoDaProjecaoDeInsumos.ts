import {
  compraDoInsumo,
  desembolsoMensal,
  necessidadeDaDieta,
  necessidadeDoPan,
  necessidadeDoSanitario,
  necessidadeDosTratos,
  somarNecessidades,
  type CompraDoInsumo,
  type NecessidadePorInsumo,
} from '@central/dominio';
import { dietaDaProjecao } from './dietaDaProjecaoDeInsumos.ts';
import {
  cabecasDoRebanhoPlanejado,
  cabecasDoRebanhoProjetado,
  categoriasPorId,
  formulasVigentes,
  itensDoPan,
  itensDoSanitario,
  operacoesDosTratos,
  type CabecasDoAno,
  type CategoriasPorId,
} from './fontesDaProjecaoDeInsumos.ts';
import {
  calculoDoInsumo,
  nomeDoInsumo,
  prazosDoInsumo,
  precoPorKgDoInsumo,
  saldoDoInsumo,
  type CadastroDosInsumos,
  type CalculoDoPan,
  type CategoriaDoCalculo,
} from './insumosDaProjecao.ts';
import type { LinhasDaProjecaoDeInsumos } from './linhasDaProjecaoDeInsumos.ts';

const MESES_DO_ANO = 12;
const FIM_DO_ANO_NO_DIA = 4;
const INICIO_DO_MES_NO_DIA = 5;
const FIM_DO_MES_NO_DIA = 7;
const SEM_CABECAS = 'Sem rebanho ativo nem rebanho planejado no PAN: PAN e sanitário sem cabeças';

export type OrigemDoRebanho = 'projetado' | 'planejado' | 'sem_rebanho';

export type InsumoProjetado = {
  readonly id: string;
  readonly nome: string;
  readonly necessidadeKg: ReadonlyArray<number>;
  readonly saldoKg: number | null;
  readonly precoKg: number | null;
  readonly desembolso: ReadonlyArray<number | null>;
  readonly estoqueSegurancaKg: number;
  readonly prazoEntregaDias: number;
  readonly compra: CompraDoInsumo;
  readonly calculo: { readonly mes: number; readonly categorias: ReadonlyArray<CategoriaDoCalculo> } | null;
};

export type ProjecaoDeInsumos = {
  readonly hoje: string;
  readonly ano: number;
  readonly mesAtual: number;
  readonly reais: 'sim' | 'nao';
  readonly pan: 'sim' | 'nao';
  readonly rebanho: OrigemDoRebanho;
  readonly insumos: ReadonlyArray<InsumoProjetado>;
  readonly fontesForaDaConta: ReadonlyArray<string>;
  readonly semConversao: ReadonlyArray<string>;
};

type Rebanho = { readonly cabecas: CabecasDoAno; readonly origem: OrigemDoRebanho };

function rebanhoDaProjecao(linhas: LinhasDaProjecaoDeInsumos, categorias: CategoriasPorId): Rebanho {
  if (linhas.rebanhoProjetado !== null) {
    return { cabecas: cabecasDoRebanhoProjetado(linhas.rebanhoProjetado), origem: 'projetado' };
  }
  if (linhas.pan.rebanhoPlanejado.length > 0) {
    return { cabecas: cabecasDoRebanhoPlanejado(linhas.pan.rebanhoPlanejado, categorias), origem: 'planejado' };
  }
  return { cabecas: Array.from({ length: MESES_DO_ANO }, () => ({})), origem: 'sem_rebanho' };
}

function nomesDasCategorias(linhas: LinhasDaProjecaoDeInsumos): ReadonlyMap<string, string> {
  return new Map(linhas.categorias.map((categoria) => [categoria.codigo, categoria.nome]));
}

type Necessidades = {
  readonly total: NecessidadePorInsumo;
  readonly pan: CalculoDoPan;
  readonly foraDaDieta: ReadonlyArray<string>;
  readonly semConversao: ReadonlyArray<string>;
};

function necessidades(linhas: LinhasDaProjecaoDeInsumos, ano: number, rebanho: Rebanho): Necessidades {
  const categorias = categoriasPorId(linhas.categorias);
  const pan: CalculoDoPan = {
    ano,
    itens: itensDoPan(linhas.pan.itens, categorias),
    cabecas: rebanho.cabecas,
    formulas: formulasVigentes(linhas.formulas, linhas.hoje),
    nomes: nomesDasCategorias(linhas),
  };
  const dieta = dietaDaProjecao(linhas.dieta, linhas.insumos);
  const itens = itensDoSanitario(linhas.sanitario, categorias);
  const sanitario = necessidadeDoSanitario({ ano, itens, cabecas: rebanho.cabecas });
  const total = somarNecessidades(
    necessidadeDoPan({ ano, itens: pan.itens, cabecas: pan.cabecas, formulas: pan.formulas }),
    necessidadeDaDieta({ ano, fases: dieta.fases }),
    necessidadeDosTratos({ ano, operacoes: operacoesDosTratos(linhas.tratos) }),
    sanitario.necessidade,
  );
  return { total, pan, foraDaDieta: dieta.foraDaConta, semConversao: sanitario.semConversao };
}

type ContextoDoInsumo = {
  readonly linhas: LinhasDaProjecaoDeInsumos;
  readonly ano: number;
  readonly mesAtual: number;
  readonly pan: CalculoDoPan;
};

function cadastroDe(linhas: LinhasDaProjecaoDeInsumos): CadastroDosInsumos {
  return { insumos: linhas.insumos, suplementos: linhas.pan.suplementos, saldos: linhas.saldos, precos: linhas.precos };
}

function insumoProjetado(
  contexto: ContextoDoInsumo,
  id: string,
  necessidadeKg: ReadonlyArray<number>,
): InsumoProjetado {
  const cadastro = cadastroDe(contexto.linhas);
  const saldoKg = saldoDoInsumo(cadastro, id);
  const precoKg = contexto.linhas.reais === 'sim' ? precoPorKgDoInsumo(cadastro, id) : null;
  const prazos = prazosDoInsumo(cadastro, id);
  return {
    id,
    nome: nomeDoInsumo(cadastro, id),
    necessidadeKg,
    saldoKg,
    precoKg,
    desembolso: desembolsoMensal(necessidadeKg, precoKg),
    ...prazos,
    compra: compraDoInsumo({ ano: contexto.ano, hoje: contexto.linhas.hoje, saldoKg, necessidadeKg, ...prazos }),
    calculo: calculoDoInsumo(contexto.pan, id, contexto.mesAtual),
  };
}

function temNecessidadeDesde(meses: ReadonlyArray<number>, mesAtual: number): boolean {
  return meses.some((kg, mes) => mes >= mesAtual && kg > 0);
}

function foraDaConta(contexto: ContextoDoInsumo, base: Necessidades, rebanho: Rebanho): ReadonlyArray<string> {
  const avisos: string[] = [];
  if (contexto.linhas.pan.publicado === 'nao') {
    avisos.push(`PAN ${String(contexto.ano)} não publicado: suplementação fora da conta`);
  }
  if (rebanho.origem === 'sem_rebanho') avisos.push(SEM_CABECAS);
  return [...new Set([...avisos, ...base.foraDaDieta])];
}

export function calcularProjecaoDeInsumos(linhas: LinhasDaProjecaoDeInsumos): ProjecaoDeInsumos {
  const ano = Number(linhas.hoje.slice(0, FIM_DO_ANO_NO_DIA));
  const mesAtual = Number(linhas.hoje.slice(INICIO_DO_MES_NO_DIA, FIM_DO_MES_NO_DIA)) - 1;
  const rebanho = rebanhoDaProjecao(linhas, categoriasPorId(linhas.categorias));
  const base = necessidades(linhas, ano, rebanho);
  const contexto: ContextoDoInsumo = { linhas, ano, mesAtual, pan: base.pan };
  const cadastro = cadastroDe(linhas);
  return {
    hoje: linhas.hoje,
    ano,
    mesAtual,
    reais: linhas.reais,
    pan: linhas.pan.publicado,
    rebanho: rebanho.origem,
    insumos: Object.entries(base.total)
      .filter(([, meses]) => temNecessidadeDesde(meses, mesAtual))
      .map(([id, meses]) => insumoProjetado(contexto, id, meses))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    fontesForaDaConta: foraDaConta(contexto, base, rebanho),
    semConversao: [...new Set(base.semConversao.map((id) => nomeDoInsumo(cadastro, id)))],
  };
}
