import type { Epoca } from '@central/dominio';

const NOME_DA_EPOCA: Readonly<Record<Epoca, string>> = { aguas: 'águas', seca: 'seca' };

const MES_DE_VIRADA_DO_ANO_AGRICOLA = 7;
const DIGITOS_DO_ANO_CURTO = 2;

export function nomeDaEpoca(epoca: Epoca): string {
  return NOME_DA_EPOCA[epoca];
}

export function anoAgricola(dia: string): string {
  const [anoTexto = '', mesTexto = ''] = dia.split('-');
  const ano = Number(anoTexto);
  const inicio = Number(mesTexto) >= MES_DE_VIRADA_DO_ANO_AGRICOLA ? ano : ano - 1;
  return `${String(inicio)}/${String(inicio + 1).slice(-DIGITOS_DO_ANO_CURTO)}`;
}
