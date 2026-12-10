import { contarDiasEntre, type DiaDaFazenda } from '../compartilhado/datas.ts';

export const DIAS_DA_RENOVACAO_CRITICA = 30;

export const DIAS_DA_RENOVACAO_PROXIMA = 60;

export type TomDaRenovacao = 'danger' | 'warning' | 'neutro';

export function diasParaARenovacao(hoje: DiaDaFazenda, fimDoContrato: DiaDaFazenda): number {
  return contarDiasEntre(hoje, fimDoContrato);
}

export function tomDaRenovacao(dias: number | null): TomDaRenovacao {
  if (dias === null) return 'neutro';
  if (dias <= DIAS_DA_RENOVACAO_CRITICA) return 'danger';
  if (dias <= DIAS_DA_RENOVACAO_PROXIMA) return 'warning';
  return 'neutro';
}
