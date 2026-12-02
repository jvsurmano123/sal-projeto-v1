import { DIAS_DO_ANO } from '../compartilhado/dias.ts';
import type { Fracao } from '../compartilhado/fracao.ts';
import { marcar } from '../compartilhado/marca.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { Epoca } from './epoca.ts';
import type { KgMsPorHa } from './kgMsPorHa.ts';
import type { KgPvPorHa } from './kgPvPorHa.ts';
import type { ParametrosDoPasto } from './parametrosDoPasto.ts';

export const VERSAO_REGRA_DA_CAPACIDADE_DE_SUPORTE = 1;

export type SuporteNasEpocas = {
  readonly nasAguas: KgPvPorHa;
  readonly naSeca: KgPvPorHa;
  readonly mediaDoAno: KgPvPorHa;
};

export type SuporteDoPasto = SuporteNasEpocas & { readonly producaoEfetiva: KgMsPorHa };

export type ForragemDoPasto = {
  readonly parametros: ParametrosDoPasto;
  readonly fracaoDeProducaoEfetiva: Fracao;
};

export type ErroDeCapacidadeDeSuporte = {
  readonly codigo: 'diferimento_acima_da_producao_efetiva';
  readonly diferimento: KgMsPorHa;
  readonly producaoEfetiva: KgMsPorHa;
};

const CAMPO_DA_EPOCA: Readonly<Record<Epoca, 'nasAguas' | 'naSeca'>> = { aguas: 'nasAguas', seca: 'naSeca' };

export function producaoEfetiva(producaoPotencial: KgMsPorHa, fracaoEfetiva: Fracao): KgMsPorHa {
  return marcar<number, 'KgMsPorHa'>(producaoPotencial * fracaoEfetiva);
}

export function capacidadeDeSuporteDoPasto({
  parametros,
  fracaoDeProducaoEfetiva,
}: ForragemDoPasto): Resultado<SuporteDoPasto, ErroDeCapacidadeDeSuporte> {
  const producao = producaoEfetiva(parametros.producaoPotencial, fracaoDeProducaoEfetiva);
  const { diferimento, diasDeSafra } = parametros;
  if (diferimento > producao) {
    return falha({ codigo: 'diferimento_acima_da_producao_efetiva', diferimento, producaoEfetiva: producao });
  }
  const diasDeSeca = DIAS_DO_ANO - diasDeSafra;
  const nasAguas = (producao - diferimento) / diasDeSafra / parametros.ofertaDeForragemNasAguas;
  const naSeca = diferimento / diasDeSeca / parametros.ofertaDeForragemNaSeca;
  return sucesso({
    producaoEfetiva: producao,
    nasAguas: emKgPvPorHa(nasAguas),
    naSeca: emKgPvPorHa(naSeca),
    mediaDoAno: emKgPvPorHa((diasDeSafra * nasAguas + diasDeSeca * naSeca) / DIAS_DO_ANO),
  });
}

export function suporteNaEpoca(suporte: SuporteNasEpocas, epoca: Epoca): KgPvPorHa {
  return suporte[CAMPO_DA_EPOCA[epoca]];
}

export function emKgPvPorHa(pesoVivoPorHectare: number): KgPvPorHa {
  return marcar<number, 'KgPvPorHa'>(pesoVivoPorHectare);
}
