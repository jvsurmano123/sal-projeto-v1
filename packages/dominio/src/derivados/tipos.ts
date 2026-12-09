import type { DiaDaFazenda, Instante } from '../compartilhado/datas.ts';
import type { AlertaDaFazenda } from '../gestao/alerta.ts';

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

export type EntradaDosAlertasDaFazenda = {
  readonly ativa: boolean;
  readonly ultimoLancamentoEm: Instante | null;
  readonly acoes: ReadonlyArray<AcaoParaAlerta>;
  readonly hoje: DiaDaFazenda;
  readonly agora: Instante;
  readonly diasSemLancamento: number;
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
