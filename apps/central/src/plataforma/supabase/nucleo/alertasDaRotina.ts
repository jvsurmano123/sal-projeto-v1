import type { AlertaDaTelaDeRotina, DadosDosAlertasDaTelaDeRotina } from '@central/aplicacao';

export type AlertaLido = {
  readonly id: string;
  readonly tipo: 'fazenda_sem_lancamentos' | 'acao_vencida';
  readonly gravidade: 'critico' | 'atencao';
  readonly titulo: string;
  readonly detalhe: string;
};

const GRAVIDADE_DA_TELA: Readonly<Record<AlertaLido['gravidade'], AlertaDaTelaDeRotina['gravidade']>> = {
  critico: 'danger',
  atencao: 'warning',
};

const ROTULO_DA_GRAVIDADE: Readonly<Record<AlertaLido['gravidade'], string>> = {
  critico: 'Crítico',
  atencao: 'Atenção',
};

const ACOES_DO_TIPO: Readonly<Record<AlertaLido['tipo'], readonly string[]>> = {
  fazenda_sem_lancamentos: ['Criar ação', 'Dispensar com motivo'],
  acao_vencida: ['Criar ação', 'Dispensar com motivo'],
};

function alertaDaTela(alerta: AlertaLido): AlertaDaTelaDeRotina {
  return {
    id: alerta.id,
    gravidade: GRAVIDADE_DA_TELA[alerta.gravidade],
    rotulo: ROTULO_DA_GRAVIDADE[alerta.gravidade],
    texto: `${alerta.titulo}: ${alerta.detalhe}`,
    acoes: ACOES_DO_TIPO[alerta.tipo],
  };
}

export function alertasDaRotina(alertas: readonly AlertaLido[]): DadosDosAlertasDaTelaDeRotina {
  return {
    alertas: alertas.toSorted((a, b) => a.id.localeCompare(b.id)).map(alertaDaTela),
  };
}
