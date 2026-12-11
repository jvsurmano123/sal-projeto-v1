import type { Resultado } from '@central/dominio';
import type { FalhaDaTela, LeitorDaTela } from './portas.ts';

export type InsumoDoSaldoDaTelaDeEstoque = {
  readonly id: string;
  readonly nome: string;
  readonly tipo: 'insumo' | 'suplemento';
  readonly unidade: 'kg' | 'sc';
  readonly saldo: number;
  readonly minimo: number;
  readonly duraDias: number | null;
  readonly custoMedio: number | null;
  readonly custoPor: 't' | 'sc';
  readonly saldoInicial?: 'desconhecido';
};

export type BatidaRecenteDaTelaDeEstoque = {
  readonly id: string;
  readonly data: string;
  readonly suplemento: string;
  readonly sacos: number;
  readonly kgPorSaco: number;
  readonly custoPorT: number;
  readonly conflito: 'sim' | 'nao';
};

export type SerieDeConsumoDaTelaDeEstoque = {
  readonly nome: string;
  readonly unidade: string;
  readonly valores: readonly number[];
};

export type DadosDosSaldosDaTelaDeEstoque = {
  readonly podeVerReais: 'sim' | 'nao';
  readonly atualizadoHaMin: number;
  readonly insumos: readonly InsumoDoSaldoDaTelaDeEstoque[];
  readonly batidas: readonly BatidaRecenteDaTelaDeEstoque[];
  readonly meses: readonly string[];
  readonly consumo: readonly SerieDeConsumoDaTelaDeEstoque[];
};

export type SituacaoDaCompraDaTelaDeEstoque = 'ok' | 'warning' | 'danger';

export type CompraDaProjecaoDaTelaDeEstoque = {
  readonly dataIso: string;
  readonly rotuloDaData: string;
  readonly detalhe: string;
  readonly situacao: SituacaoDaCompraDaTelaDeEstoque;
};

export type CompraSemDataDaProjecaoDaTelaDeEstoque = {
  readonly situacao: 'saldo_desconhecido' | 'sem_furo';
  readonly detalhe: string;
};

export type CategoriaDoCalculoDaTelaDeEstoque = {
  readonly categoria: string;
  readonly cabecas: number;
  readonly gramasPorCabecaDia: number;
  readonly kg: number;
};

export type InsumoDaProjecaoDaTelaDeEstoque = {
  readonly id: string;
  readonly nome: string;
  readonly precoPorT: number | null;
  readonly precoPorKg: number | null;
  readonly saldoHojeKg: number | null;
  readonly necessidadeKg: readonly (number | null)[];
  readonly desembolso: readonly (number | null)[];
  readonly compra: CompraDaProjecaoDaTelaDeEstoque | CompraSemDataDaProjecaoDaTelaDeEstoque;
  readonly calculo: {
    readonly mes: string;
    readonly categorias: readonly CategoriaDoCalculoDaTelaDeEstoque[];
  } | null;
};

export type DadosDaProjecaoDaTelaDeEstoque = {
  readonly podeVerReais: 'sim' | 'nao';
  readonly pan: string;
  readonly prazoDoFornecedorDias: number;
  readonly meses: readonly string[];
  readonly insumos: readonly InsumoDaProjecaoDaTelaDeEstoque[];
  readonly fontesForaDaConta: readonly string[];
  readonly semConversao: readonly string[];
};

export type VersaoDoPrecoDaTelaDeEstoque = {
  readonly valeDesde: string;
  readonly preco: number;
  readonly fornecedor: string;
};

export type PrecoDoClienteDaTelaDeEstoque = {
  readonly id: string;
  readonly insumo: string;
  readonly unidade: string;
  readonly preco: number;
  readonly tabelaMaxima: number | null;
  readonly valeDesdeIso: string;
  readonly fornecedor: string;
  readonly historico: readonly VersaoDoPrecoDaTelaDeEstoque[];
};

export type DadosDaTabelaDePrecosDaTelaDeEstoque = {
  readonly podeVerReais: 'sim' | 'nao';
  readonly hojeIso: string;
  readonly limiteDeIdadeEmMeses: number;
  readonly precos: readonly PrecoDoClienteDaTelaDeEstoque[];
};

export type ItemDoCatalogoDeInsumos = {
  readonly codigo: string;
  readonly nome: string;
  readonly tipo: string;
  readonly unidade: string;
};

export type LeitorDoCatalogoDeInsumos = (
  fazendaId: string,
) => Promise<Resultado<ReadonlyArray<ItemDoCatalogoDeInsumos>, FalhaDaTela>>;

export type LeitorEstoque = {
  readonly saldos: LeitorDaTela<DadosDosSaldosDaTelaDeEstoque>;
  readonly projecaoDeInsumos: LeitorDaTela<DadosDaProjecaoDaTelaDeEstoque>;
  readonly tabelaDePrecos: LeitorDaTela<DadosDaTabelaDePrecosDaTelaDeEstoque>;
  readonly catalogoDeInsumos?: LeitorDoCatalogoDeInsumos;
};
