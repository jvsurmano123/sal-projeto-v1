import type { DiaDaFazenda, Instante } from '../compartilhado/datas.ts';
import type { AlertaDaFazenda } from '../gestao/alerta.ts';
import type { FrequenciaDeVisita } from '../gestao/frequencia.ts';

export const TIPOS_DO_FATO_DE_AVISO = ['transferencia_sem_resposta', 'nps_sem_resposta'] as const;

export type TipoDoFatoDeAviso = (typeof TIPOS_DO_FATO_DE_AVISO)[number];

export const PAPEIS_DESTINATARIOS_DO_FATO = [
  'dono_cliente',
  'consultor_responsavel',
  'consultor_secundario',
  'gestor_regiao',
  'diretoria',
] as const;

export const PERFIS_DESTINATARIOS_DO_FATO = [
  'admin',
  'gerente',
  'capataz',
  'vaqueiro',
  'suplementador',
  'leitura',
] as const;

export type PapelDestinatarioDoFato = (typeof PAPEIS_DESTINATARIOS_DO_FATO)[number];

export type PerfilDestinatarioDoFato = (typeof PERFIS_DESTINATARIOS_DO_FATO)[number];

export type FatoDeAvisoDoMotor = {
  readonly tipo: TipoDoFatoDeAviso;
  readonly ocorrencia: string;
  readonly origemId: string | null;
  readonly papeisDestinatarios: ReadonlyArray<PapelDestinatarioDoFato>;
  readonly perfisDestinatarios: ReadonlyArray<PerfilDestinatarioDoFato>;
  readonly gravidade: AlertaDaFazenda['gravidade'];
  readonly titulo: string;
  readonly texto: string;
};

export type AcaoParaAlerta = {
  readonly id: string;
  readonly titulo: string;
  readonly prazo: DiaDaFazenda;
  readonly prioridade: 'baixa' | 'media' | 'alta';
  readonly situacao: 'aberta' | 'feita' | 'validada' | 'cancelada';
};

export type AlertaEsperado = {
  readonly tipo: AlertaDaFazenda['tipo'];
  readonly origemId: string | null;
  readonly gravidade: AlertaDaFazenda['gravidade'];
  readonly titulo: string;
  readonly detalhe: string;
};

export type AlertaVigente = {
  readonly id: string;
  readonly tipo: AlertaDaFazenda['tipo'];
  readonly origemId: string | null;
};

export type MorteParaAlerta = {
  readonly id: string;
  readonly diaFato: DiaDaFazenda;
  readonly cabecas: number;
};

export type EstoqueParaAlerta = {
  readonly suplementoId: string;
  readonly nome: string;
  readonly saldoSacos: number;
  readonly consumoDiarioSacos: number;
};

export type SanidadeParaAlerta = {
  readonly itemId: string;
  readonly nome: string;
  readonly ano: number;
  readonly mes: number;
  readonly aplicada: boolean;
};

export type CategoriaSemPlanoNoPan = {
  readonly categoriaId: string;
  readonly nome: string;
  readonly comPlano: boolean;
};

export type LimitesDosAlertas = {
  readonly mortalidade: { readonly percentual: number; readonly janelaDias: number };
  readonly estoque: { readonly dias: number };
};

export type LimitesDaRotina = {
  readonly renovacao: { readonly dias: number } | null;
  readonly frequencia: { readonly toleranciaDias: number } | null;
};

export type ContratoParaAlerta = {
  readonly contratoId: string;
  readonly inicio: DiaDaFazenda;
  readonly fim: DiaDaFazenda;
  readonly frequencia: FrequenciaDeVisita | null;
};

export type RotinaParaAlerta = {
  readonly contrato: ContratoParaAlerta | null;
  readonly ultimaVisitaConcluida: DiaDaFazenda | null;
  readonly limites: LimitesDaRotina;
};

export type PrazosDasEntregas = {
  readonly relatorioDias: number;
  readonly fechamentoDia: number;
  readonly panDia: number;
};

export type VisitaParaEntrega = {
  readonly visitaId: string;
  readonly dia: DiaDaFazenda;
  readonly relatorioEntregue: boolean;
};

export type EntregasParaAlerta = {
  readonly prazos: PrazosDasEntregas | null;
  readonly inicioDoContrato: DiaDaFazenda | null;
  readonly visitasConcluidas: ReadonlyArray<VisitaParaEntrega>;
  readonly mesesFechados: ReadonlyArray<string>;
  readonly anosComPanEntregue: ReadonlyArray<number>;
};

export type EntradaDosAlertasDaFazenda = {
  readonly ativa: boolean;
  readonly ultimoLancamentoEm: Instante | null;
  readonly temEventos?: boolean;
  readonly acoes: ReadonlyArray<AcaoParaAlerta>;
  readonly hoje: DiaDaFazenda;
  readonly agora: Instante;
  readonly diasSemLancamento: number;
  readonly mortes?: ReadonlyArray<MorteParaAlerta>;
  readonly rebanho?: number;
  readonly estoques?: ReadonlyArray<EstoqueParaAlerta>;
  readonly sanidades?: ReadonlyArray<SanidadeParaAlerta>;
  readonly categoriasSemPlanoNoPan?: ReadonlyArray<CategoriaSemPlanoNoPan>;
  readonly limites?: LimitesDosAlertas | null;
  readonly rotina?: RotinaParaAlerta | null;
  readonly entregas?: EntregasParaAlerta | null;
};

export type ReconciliacaoDeAlertas = {
  readonly abrir: ReadonlyArray<AlertaEsperado>;
  readonly fechar: ReadonlyArray<string>;
};

export type TransferenciaPendenteNoMotor = {
  readonly eventoId: string;
  readonly sincronizadoEm: Instante;
};

export type EntradaDoNpsSemResposta = {
  readonly clienteId: string;
  readonly trimestre: string;
  readonly inicioDoTrimestre: DiaDaFazenda;
  readonly hoje: DiaDaFazenda;
  readonly resposta: 'respondida' | 'sem_resposta';
};

export type TrimestreDaFazenda = {
  readonly trimestre: string;
  readonly inicio: DiaDaFazenda;
};
