import type { AjusteLocalDaFazenda, ParametrosDeManejoInformados } from '@central/dominio';
import { dePercentual, emPercentual, formatarNumero, NOMES_DOS_MESES } from './formatos.ts';

export type CampoAjustavel = keyof AjusteLocalDaFazenda['valores'];

export type ParametroAjustavel = {
  readonly campo: CampoAjustavel;
  readonly rotulo: string;
  readonly unidade: '% PV' | 'mês';
};

const OF_NAS_AGUAS: ParametroAjustavel = { campo: 'ofertaDeForragemNasAguas', rotulo: 'OF nas águas', unidade: '% PV' };

export const PARAMETROS_AJUSTAVEIS: ReadonlyArray<ParametroAjustavel> = [
  OF_NAS_AGUAS,
  { campo: 'ofertaDeForragemNaSeca', rotulo: 'OF na seca', unidade: '% PV' },
  { campo: 'consumoDoPesoVivo', rotulo: 'Consumo', unidade: '% PV' },
  { campo: 'mesDeInicioDasAguas', rotulo: 'Mês de início das águas', unidade: 'mês' },
];

export function parametroAjustavel(campo: CampoAjustavel): ParametroAjustavel {
  return PARAMETROS_AJUSTAVEIS.find((parametro) => parametro.campo === campo) ?? OF_NAS_AGUAS;
}

export function formatarValorDoParametro(campo: CampoAjustavel, valor: number) {
  if (parametroAjustavel(campo).unidade === 'mês') return NOMES_DOS_MESES[valor - 1] ?? '—';
  return `${formatarNumero(emPercentual(valor), 1)} % PV`;
}

export function valorParaExibir(campo: CampoAjustavel, valor: number) {
  return parametroAjustavel(campo).unidade === 'mês' ? valor : emPercentual(valor);
}

export function valorInformado(campo: CampoAjustavel, exibido: number) {
  return parametroAjustavel(campo).unidade === 'mês' ? exibido : dePercentual(exibido);
}

export function valorDoPadrao(parametros: ParametrosDeManejoInformados, campo: CampoAjustavel) {
  return parametros[campo];
}
