import type { OrigemDoPeso } from '@central/aplicacao';
import type { Fuso, Instante } from '@central/dominio';

const LOCALIDADE = 'pt-BR';
const QUILOS_POR_TONELADA = 1000;
const CEM_POR_CENTO = 100;
export const APROXIMADO = '≈';
export const MENOS = '−';
export const SEM_VALOR = '—';

const formatadores = new Map<number, Intl.NumberFormat>();

function formatadorCom(casas: number): Intl.NumberFormat {
  const existente = formatadores.get(casas);
  if (existente !== undefined) return existente;
  const novo = new Intl.NumberFormat(LOCALIDADE, { minimumFractionDigits: casas, maximumFractionDigits: casas });
  formatadores.set(casas, novo);
  return novo;
}

export function formatarNumero(valor: number, casas = 0): string {
  const texto = formatadorCom(casas).format(Math.abs(valor));
  return valor < 0 && texto.replace(/[0,.]/g, '') !== '' ? `${MENOS}${texto}` : texto;
}

export function formatarComSinal(valor: number, casas = 0): string {
  const texto = formatarNumero(valor, casas);
  return valor > 0 && texto !== formatarNumero(0, casas) ? `+${texto}` : texto;
}

export function comOrigem(texto: string, origem: OrigemDoPeso | null): string {
  return origem === 'estimado' ? `${APROXIMADO} ${texto}` : texto;
}

export function formatarPercentual(relacao: number): string {
  return `${formatarNumero(relacao * CEM_POR_CENTO)}%`;
}

export function formatarToneladasDeQuilos(quilos: number): string {
  return `${formatarNumero(quilos / QUILOS_POR_TONELADA)} t`;
}

export function formatarReais(valor: number): string {
  return `R$ ${formatarNumero(valor, 2)}`;
}

function partesDoInstante(instante: Instante, fuso: Fuso) {
  const partes = new Intl.DateTimeFormat(LOCALIDADE, {
    timeZone: fuso,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instante));
  const parte = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((atual) => atual.type === tipo)?.value ?? '';
  return { data: `${parte('day')}/${parte('month')}/${parte('year')}`, hora: `${parte('hour')}:${parte('minute')}` };
}

export function formatarDataDoInstante(instante: Instante, fuso: Fuso): string {
  return partesDoInstante(instante, fuso).data;
}

export function formatarDataEHora(instante: Instante, fuso: Fuso): string {
  const { data, hora } = partesDoInstante(instante, fuso);
  return `${data} às ${hora}`;
}

export function formatarDia(dia: string): string {
  const [ano = '', mes = '', diaDoMes = ''] = dia.split('-');
  return `${diaDoMes}/${mes}/${ano}`;
}
