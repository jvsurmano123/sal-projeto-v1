import type { EstadoDoSelo } from '@central/ui';
import type { MesDoCronogramaDaTelaDePlanos } from '@central/aplicacao';

export const TODOS_OS_SISTEMAS = 'todos';

export function somar(contagem: Readonly<Record<string, number>> | null, sistema: string) {
  if (contagem === null) return 0;
  if (sistema === TODOS_OS_SISTEMAS) return Object.values(contagem).reduce((soma, valor) => soma + valor, 0);
  return contagem[sistema] ?? 0;
}

export function ocupacaoDoMes(mes: MesDoCronogramaDaTelaDePlanos, capacidade: number) {
  return Math.round((mes.emTerminacao / capacidade) * 100);
}

export type SituacaoDoMes = {
  readonly estado: EstadoDoSelo | 'neutro';
  readonly palavra: string;
};

function variacao(real: number, plano: number) {
  const percentual = Math.round((real / plano - 1) * 100);
  if (percentual === 0) return '0%';
  return `${percentual > 0 ? '+' : '−'}${String(Math.abs(percentual))}%`;
}

export function situacaoDoMes(mes: MesDoCronogramaDaTelaDePlanos, sistema: string, capacidade: number): SituacaoDoMes {
  const plano = somar(mes.saem, sistema);
  const real = somar(mes.realizado, sistema);
  if (mes.emAndamento === 'sim') {
    return { estado: 'info', palavra: `Em andamento · ${String(real)}/${String(plano)}` };
  }
  if (mes.realizado !== null && plano > 0) {
    const razao = real / plano;
    if (razao >= 0.95) return { estado: 'ok', palavra: `Na meta · ${variacao(real, plano)}` };
    if (razao >= 0.8) return { estado: 'warning', palavra: `Atenção · ${variacao(real, plano)}` };
    return { estado: 'danger', palavra: `Crítico · ${variacao(real, plano)}` };
  }
  if (plano === 0) return { estado: 'neutro', palavra: 'Sem abate no mês' };
  if (ocupacaoDoMes(mes, capacidade) > 100) return { estado: 'danger', palavra: 'Acima da capacidade' };
  return { estado: 'neutro', palavra: 'Planejado' };
}

export function totaisDoCronograma(meses: readonly MesDoCronogramaDaTelaDePlanos[], sistema: string) {
  const entram = meses.reduce((soma, mes) => soma + somar(mes.entram, sistema), 0);
  const saem = meses.reduce((soma, mes) => soma + somar(mes.saem, sistema), 0);
  const medidos = meses.filter((mes) => mes.realizado !== null);
  const realizado = medidos.reduce((soma, mes) => soma + somar(mes.realizado, sistema), 0);
  const planoMedido = medidos.reduce((soma, mes) => soma + somar(mes.saem, sistema), 0);
  const pico = Math.max(0, ...meses.map((mes) => mes.emTerminacao));
  return { entram, saem, realizado, planoMedido, pico };
}

export function numero(valor: number) {
  return valor.toLocaleString('pt-BR');
}

export function percentualComSinal(real: number, plano: number) {
  if (plano === 0) return '—';
  return variacao(real, plano);
}
