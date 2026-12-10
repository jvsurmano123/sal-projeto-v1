import type { DadosDosSaldosDaTelaDeEstoque, InsumoDoSaldoDaTelaDeEstoque } from '@central/aplicacao';

const QUILOS_POR_TONELADA = 1000;
const MILISSEGUNDOS_POR_MINUTO = 60_000;

export type LinhaDoSaldo = {
  readonly id: string;
  readonly insumo_fazenda_id: string | null;
  readonly quilos: number | null;
  readonly sacos: number | null;
  readonly atualizado_em: string;
  readonly insumo_fazenda: { readonly nome: string; readonly estoque_seguranca_kg: number | null } | null;
  readonly suplemento: {
    readonly nome: string;
    readonly embalagem: ReadonlyArray<{ readonly peso_kg: number; readonly ativo: boolean }>;
  } | null;
  readonly estoque_custo: CustoDoSaldo | ReadonlyArray<CustoDoSaldo> | null;
};

type CustoDoSaldo = { readonly quilos_com_preco: number; readonly valor_pago: number };

export type InsumoAtivoDaFazenda = {
  readonly id: string;
  readonly nome: string;
  readonly estoque_seguranca_kg: number | null;
};

function custoDaLinha(custo: LinhaDoSaldo['estoque_custo']): CustoDoSaldo | null {
  if (custo === null) return null;
  if ('quilos_com_preco' in custo) return custo;
  return custo[0] ?? null;
}

function reaisPorQuilo(linha: LinhaDoSaldo): number | null {
  const custo = custoDaLinha(linha.estoque_custo);
  if (custo === null || custo.quilos_com_preco <= 0) return null;
  return custo.valor_pago / custo.quilos_com_preco;
}

function insumoDaLinha(linha: LinhaDoSaldo): InsumoDoSaldoDaTelaDeEstoque | undefined {
  const porQuilo = reaisPorQuilo(linha);
  if (linha.insumo_fazenda !== null && linha.quilos !== null) {
    return {
      id: linha.insumo_fazenda_id ?? linha.id,
      nome: linha.insumo_fazenda.nome,
      tipo: 'insumo',
      unidade: 'kg',
      saldo: linha.quilos,
      minimo: linha.insumo_fazenda.estoque_seguranca_kg ?? 0,
      duraDias: null,
      custoMedio: porQuilo === null ? null : porQuilo * QUILOS_POR_TONELADA,
      custoPor: 't',
    };
  }
  if (linha.suplemento !== null && linha.sacos !== null) {
    const saco = linha.suplemento.embalagem.find((embalagem) => embalagem.ativo);
    return {
      id: linha.id,
      nome: linha.suplemento.nome,
      tipo: 'suplemento',
      unidade: 'sc',
      saldo: linha.sacos,
      minimo: 0,
      duraDias: null,
      custoMedio: porQuilo === null || saco === undefined ? null : porQuilo * saco.peso_kg,
      custoPor: 'sc',
    };
  }
  return undefined;
}

function insumoSemContagem(insumo: InsumoAtivoDaFazenda): InsumoDoSaldoDaTelaDeEstoque {
  return {
    id: insumo.id,
    nome: insumo.nome,
    tipo: 'insumo',
    unidade: 'kg',
    saldo: 0,
    minimo: insumo.estoque_seguranca_kg ?? 0,
    duraDias: null,
    custoMedio: null,
    custoPor: 't',
    saldoInicial: 'desconhecido',
  };
}

function semSaldoNoBanco(
  linhas: ReadonlyArray<LinhaDoSaldo>,
  ativos: ReadonlyArray<InsumoAtivoDaFazenda>,
): ReadonlyArray<InsumoDoSaldoDaTelaDeEstoque> {
  const comSaldo = new Set(linhas.map((linha) => linha.insumo_fazenda_id));
  return ativos.filter((insumo) => !comSaldo.has(insumo.id)).map(insumoSemContagem);
}

export function saldosDasLinhas(
  linhas: ReadonlyArray<LinhaDoSaldo>,
  podeVerReais: 'sim' | 'nao',
  momento: { readonly agora: number; readonly ativos?: ReadonlyArray<InsumoAtivoDaFazenda> },
): DadosDosSaldosDaTelaDeEstoque {
  const { agora, ativos = [] } = momento;
  const insumos = [
    ...linhas.map(insumoDaLinha).filter((insumo) => insumo !== undefined),
    ...semSaldoNoBanco(linhas, ativos),
  ].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const maisRecente = Math.max(0, ...linhas.map((linha) => Date.parse(linha.atualizado_em)));
  return {
    podeVerReais,
    atualizadoHaMin:
      linhas.length === 0 ? 0 : Math.max(0, Math.floor((agora - maisRecente) / MILISSEGUNDOS_POR_MINUTO)),
    insumos,
    batidas: [],
    meses: [],
    consumo: [],
  };
}
