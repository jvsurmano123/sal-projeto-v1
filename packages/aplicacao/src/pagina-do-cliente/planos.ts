import type { Resultado } from '@central/dominio';
import type { LeitorDaTela } from './portas.ts';

export type SistemaDaTelaDePlanos = {
  readonly id: string;
  readonly nome: string;
  readonly diasPadrao: number | null;
  readonly capacidade: number | null;
  readonly ativo: 'sim' | 'nao';
};

export type EntradaDaTelaDePlanos = {
  readonly id: string;
  readonly categoriaId: string | null;
  readonly data: string;
  readonly sistemaId: string;
  readonly cabecas: number;
  readonly dias: number;
  readonly saida: string;
  readonly situacao: 'planejada' | 'realizada' | 'cancelada';
  readonly cabecasReais: number | null;
  readonly pesoMedioKg?: number | null;
};

export type ContagemPorSistemaDaTelaDePlanos = Readonly<Record<string, number>>;

export type MesDoCronogramaDaTelaDePlanos = {
  readonly mes: string;
  readonly entram: ContagemPorSistemaDaTelaDePlanos;
  readonly emTerminacao: number;
  readonly saem: ContagemPorSistemaDaTelaDePlanos;
  readonly realizado: ContagemPorSistemaDaTelaDePlanos | null;
  readonly emAndamento: 'sim' | 'nao';
};

export type VersaoDoPlanoDaTelaDePlanos = {
  readonly versao: number;
  readonly nota: string;
};

export type CategoriaDoPlanoDaTelaDePlanos = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
};

export type DadosDoPlanoTaticoDaTelaDePlanos = {
  readonly titulo: string;
  readonly ano: number;
  readonly revisao: number;
  readonly versaoPublicada: number;
  readonly alteracoes: number;
  readonly detalheDaBase: string;
  readonly editando: string;
  readonly periodo: string;
  readonly capacidadeDoConfinamento: number;
  readonly sistemaDoConfinamento: string;
  readonly versoes: readonly VersaoDoPlanoDaTelaDePlanos[];
  readonly categorias: readonly CategoriaDoPlanoDaTelaDePlanos[];
  readonly sistemas: readonly SistemaDaTelaDePlanos[];
  readonly entradas: readonly EntradaDaTelaDePlanos[];
  readonly meses: readonly MesDoCronogramaDaTelaDePlanos[];
};

export type ItemDoCalendarioDaTelaDePlanos = {
  readonly categoriaId: string;
  readonly mes: number;
  readonly produtoId: string;
  readonly dose: number;
  readonly unidadeDose: 'ml' | 'g' | 'dose';
  readonly obrigatorio: boolean;
};

export type CelulaDoCalendarioDaTelaDePlanos = {
  readonly texto: string;
  readonly itens: readonly ItemDoCalendarioDaTelaDePlanos[];
  readonly obrigatoria: 'sim' | 'nao';
  readonly alterada: 'sim' | 'nao';
  readonly erro: string | null;
};

export type CategoriaDoCalendarioDaTelaDePlanos = {
  readonly id: string;
  readonly nome: string;
  readonly detalhe: string;
  readonly celulas: readonly (CelulaDoCalendarioDaTelaDePlanos | null)[];
};

export type DadosDoCalendarioSanitarioDaTelaDePlanos = {
  readonly ano: number;
  readonly revisao: number | null;
  readonly produtos: readonly { readonly id: string; readonly nome: string }[];
  readonly titulo: string;
  readonly versaoPublicada: number;
  readonly modeloDeBase: string;
  readonly substitui: string;
  readonly vigenteDesde: string;
  readonly epocas: readonly ('aguas' | 'seca')[];
  readonly categorias: readonly CategoriaDoCalendarioDaTelaDePlanos[];
  readonly categoriasPublicadas?: readonly CategoriaDoCalendarioDaTelaDePlanos[];
  readonly modelos: readonly { readonly id: string; readonly nome: string; readonly origem: string }[];
};

export type IndicadorDeMetaDaTelaDePlanos = {
  readonly id: string;
  readonly nome: string;
  readonly tipo: 'núcleo' | 'opcional';
  readonly realizado: string;
  readonly realizadoEstimado: 'sim' | 'nao';
  readonly sugestao: string;
  readonly acordado: string | null;
  readonly situacao: {
    readonly estado: 'ok' | 'warning' | 'danger' | 'estimated';
    readonly palavra: string;
  };
  readonly serie: {
    readonly meta: number;
    readonly unidade: string;
    readonly mesAtual: number;
    readonly meses: readonly (number | null)[];
  } | null;
};

export type DadosDasMetasDaTelaDePlanos = {
  readonly titulo: string;
  readonly estado: string;
  readonly descricao: string;
  readonly anoRealizado: number;
  readonly anoAcordado: number;
  readonly faixas: { readonly ok: number; readonly atencao: number };
  readonly observacao: string;
  readonly indicadores: readonly IndicadorDeMetaDaTelaDePlanos[];
  readonly opcionaisDisponiveis: readonly { readonly id: string; readonly nome: string }[];
};

export type FalhaDaGravacaoDaTela = { readonly codigo: string; readonly campo?: string };

export type GravacaoDaTela = Promise<Resultado<unknown, FalhaDaGravacaoDaTela>>;

export type PedidoDoRascunhoDoCalendario = {
  readonly fazendaId: string;
  readonly ano: number;
  readonly revisao: number;
  readonly itens: readonly ItemDoCalendarioDaTelaDePlanos[];
};

export type PedidoDePublicarCalendario = {
  readonly fazendaId: string;
  readonly ano: number;
  readonly versaoEsperada: number | null;
};

export type PedidoDoRascunhoDoPlanoTatico = {
  readonly fazendaId: string;
  readonly ano: number;
  readonly revisao: number;
  readonly periodo: string;
  readonly capacidadeDoConfinamento: number;
  readonly sistemaDoConfinamento: string;
  readonly sistemas: readonly SistemaDaTelaDePlanos[];
  readonly entradas: readonly EntradaDaTelaDePlanos[];
};

export type PedidoDePublicarPlanoTatico = PedidoDoRascunhoDoPlanoTatico & {
  readonly versaoEsperada: number | null;
};

export type GravadorDoPlanoTatico = {
  readonly salvarRascunho: (pedido: PedidoDoRascunhoDoPlanoTatico) => GravacaoDaTela;
  readonly publicar: (pedido: PedidoDePublicarPlanoTatico) => GravacaoDaTela;
};

export type GravadorDoCalendarioSanitario = {
  readonly salvarRascunho: (pedido: PedidoDoRascunhoDoCalendario) => GravacaoDaTela;
  readonly publicar: (pedido: PedidoDePublicarCalendario) => GravacaoDaTela;
};

export type LeitorPlanos = {
  readonly planoTatico: LeitorDaTela<DadosDoPlanoTaticoDaTelaDePlanos>;
  readonly calendarioSanitario: LeitorDaTela<DadosDoCalendarioSanitarioDaTelaDePlanos>;
  readonly gravacaoDoCalendarioSanitario?: GravadorDoCalendarioSanitario;
  readonly gravacaoDoPlanoTatico?: GravadorDoPlanoTatico;
  readonly metas: LeitorDaTela<DadosDasMetasDaTelaDePlanos>;
};
