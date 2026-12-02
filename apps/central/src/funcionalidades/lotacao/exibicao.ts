import type { Epoca, OrigemDoPeso } from '@central/dominio';

const PREFIXO_ESTIMADO = '≈ ';
const MENOS = '−';
const CEM = 100;

export const EPOCAS = [
  { id: 'aguas', rotulo: 'Águas · nov a mar', curto: 'águas' },
  { id: 'seca', rotulo: 'Seca · abr a out', curto: 'seca' },
] as const satisfies ReadonlyArray<{ readonly id: Epoca; readonly rotulo: string; readonly curto: string }>;

export function nomeDaEpoca(epoca: Epoca): string {
  return epoca === 'aguas' ? 'águas' : 'seca';
}

export function outraEpoca(epoca: Epoca): Epoca {
  return epoca === 'aguas' ? 'seca' : 'aguas';
}

export function comOrigem(texto: string, origem: OrigemDoPeso): string {
  return origem === 'estimado' ? `${PREFIXO_ESTIMADO}${texto}` : texto;
}

export function inteiro(valor: number): string {
  return trocarMenos(Math.round(valor).toLocaleString('pt-BR'));
}

export function decimal(valor: number, casas = 2): string {
  return trocarMenos(valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }));
}

export function percentual(fracao: number, casas = 0): string {
  return `${decimal(fracao * CEM, casas)}%`;
}

export function comSinal(valor: number): string {
  const arredondado = Math.round(valor);
  if (arredondado > 0) return `+${inteiro(arredondado)}`;
  return inteiro(arredondado);
}

export function dataDoDia(dia: string): string {
  const [, mes = '', diaDoMes = ''] = dia.split('-');
  return `${diaDoMes}/${mes}`;
}

export function dataCurta(dia: string): string {
  const [ano = '', mes = '', diaDoMes = ''] = dia.split('-');
  return `${diaDoMes}/${mes}/${ano}`;
}

function trocarMenos(texto: string): string {
  return texto.replace('-', MENOS);
}

export function plural(quantidade: number, singular: string, varios: string): string {
  return `${quantidade.toLocaleString('pt-BR')} ${quantidade === 1 ? singular : varios}`;
}

export function naEpoca(epoca: Epoca): string {
  return `${epoca === 'aguas' ? 'nas' : 'na'} ${nomeDaEpoca(epoca)}`;
}
