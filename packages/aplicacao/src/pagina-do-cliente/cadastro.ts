import type { GravacaoDaTela } from './planos.ts';
import type { LeitorDaTela } from './portas.ts';

export type RetiroDaTelaDeCadastro = {
  readonly id: string;
  readonly nome: string;
  readonly pastos: number;
  readonly capataz: string | null;
  readonly capatazes: ReadonlyArray<string>;
  readonly currais: number;
  readonly cochos: number;
  readonly pluviometros: number;
};

export type PastoDaTelaDeCadastro = {
  readonly id: string;
  readonly retiroId: string;
  readonly nome: string;
  readonly areaHa: number;
  readonly areaEstimada: 'sim' | 'nao';
  readonly areaCalculada?: number | null;
  readonly valeACalculada?: boolean;
  readonly capacidadeUa: number | null;
  readonly capim: string;
  readonly cochos: number;
};

export type CurralDaTelaDeCadastro = {
  readonly id: string;
  readonly retiroId: string;
  readonly nome: string;
  readonly sistemaDeTerminacaoId: string | null;
};

export type CochoDaTelaDeCadastro = {
  readonly id: string;
  readonly nome: string;
  readonly pastoId: string;
  readonly principal: boolean;
};

export type PluviometroDaTelaDeCadastro = {
  readonly id: string;
  readonly retiroId: string;
  readonly nome: string;
};

export type SistemaDeTerminacaoDaTelaDeCadastro = { readonly id: string; readonly nome: string };

export type CapatazDaTelaDeCadastro = {
  readonly usuarioId: string;
  readonly nome: string;
  readonly retiros: ReadonlyArray<string>;
};

export type DadosDaEstruturaDaTelaDeCadastro = {
  readonly fazenda: string;
  readonly retiros: readonly RetiroDaTelaDeCadastro[];
  readonly pastos: readonly PastoDaTelaDeCadastro[];
  readonly currais: readonly CurralDaTelaDeCadastro[];
  readonly cochos: readonly CochoDaTelaDeCadastro[];
  readonly pluviometros: readonly PluviometroDaTelaDeCadastro[];
  readonly sistemasDeTerminacao: readonly SistemaDeTerminacaoDaTelaDeCadastro[];
  readonly capatazes: readonly CapatazDaTelaDeCadastro[];
  readonly racas: number;
};

export type DadosDoContratoDaTelaDeCadastro = {
  readonly vigenciaInicio: string;
  readonly vigenciaFim: string;
  readonly renovaEmDias: number;
  readonly plano: string;
  readonly visitasPorMes: number;
  readonly visitasFeitas: number;
  readonly visitasPrevistas: number;
  readonly escopo: readonly string[];
  readonly consultores: readonly { readonly nome: string; readonly papel: string }[];
};

export type DadosDasConfiguracoesDaTelaDeCadastro = {
  readonly fazenda: string;
  readonly pesoDoSacoKg: number;
  readonly capacidadeDoVeiculoKg: number | null;
  readonly racas: readonly string[];
};

export type PoligonoDaTelaDeCadastro = {
  readonly id: string;
  readonly nome: string;
  readonly retiroId: string | null;
  readonly areaHa: number;
  readonly pontos: string;
};

export type DadosDaImportacaoDaTelaDeCadastro = {
  readonly arquivo: string;
  readonly tamanhoKb: number;
  readonly retiros: readonly { readonly id: string; readonly nome: string }[];
  readonly retiroPadraoId: string;
  readonly poligonosOcultos: number;
  readonly poligonos: readonly PoligonoDaTelaDeCadastro[];
};

export type PedidoDeSalvarConfiguracaoDaFazenda = {
  readonly fazendaId: string;
  readonly pesoDoSacoKg: number;
  readonly capacidadeDoVeiculoKg: number | null;
};

export type GravadorDasConfiguracoesDaFazenda = {
  readonly salvar: (pedido: PedidoDeSalvarConfiguracaoDaFazenda) => GravacaoDaTela;
};

export type LeitorCadastro = {
  readonly estrutura: LeitorDaTela<DadosDaEstruturaDaTelaDeCadastro>;
  readonly contrato: LeitorDaTela<DadosDoContratoDaTelaDeCadastro>;
  readonly configuracoes: LeitorDaTela<DadosDasConfiguracoesDaTelaDeCadastro>;
  readonly gravacaoDasConfiguracoes?: GravadorDasConfiguracoesDaFazenda;
  readonly importacao: LeitorDaTela<DadosDaImportacaoDaTelaDeCadastro>;
};
