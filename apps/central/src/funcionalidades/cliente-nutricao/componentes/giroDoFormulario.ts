export type Formulario = {
  id: string;
  loteId: string;
  retiroId: string;
  currais: string;
  entrada: string;
  saida: string;
  cabecas: string;
  pesoEntradaKg: string;
  pesoSaidaKg: string;
  nutricaoCabDia: string;
  operacionalCabDia: string;
  precoArrobaVenda: string;
  situacao: 'em-andamento' | 'finalizado';
};

import type { DadosDoConfinamentoDaTelaDeNutricao, GiroDoConfinamentoDaTelaDeNutricao } from '@central/aplicacao';

type Giro = GiroDoConfinamentoDaTelaDeNutricao;
type Lote = DadosDoConfinamentoDaTelaDeNutricao['lotes'][number];

export const FORMULARIO_VAZIO: Formulario = {
  id: '',
  loteId: '',
  retiroId: '',
  currais: '',
  entrada: '',
  saida: '',
  cabecas: '',
  pesoEntradaKg: '',
  pesoSaidaKg: '',
  nutricaoCabDia: '0',
  operacionalCabDia: '0',
  precoArrobaVenda: '',
  situacao: 'em-andamento',
};

export function formularioDoGiro(
  giro: Giro | undefined,
  lotes: ReadonlyArray<Lote>,
  retiros: DadosDoConfinamentoDaTelaDeNutricao['retirosDaFazenda'],
): Formulario {
  if (giro === undefined) return FORMULARIO_VAZIO;
  return {
    id: giro.id,
    loteId: lotes.find((lote) => lote.nome === giro.lote)?.id ?? '',
    retiroId: retiros.find((retiro) => retiro.nome === giro.retiro)?.id ?? '',
    currais: giro.currais,
    entrada: `${giro.ano}-${giro.entrada.slice(3, 5)}-${giro.entrada.slice(0, 2)}`,
    saida: giro.saida === 'em andamento' ? '' : `${giro.ano}-${giro.saida.slice(3, 5)}-${giro.saida.slice(0, 2)}`,
    cabecas: String(giro.cabecas),
    pesoEntradaKg: String(giro.pesoEntradaKg),
    pesoSaidaKg: giro.pesoSaidaKg === null ? '' : String(giro.pesoSaidaKg),
    nutricaoCabDia: String(giro.nutricaoCabDia),
    operacionalCabDia: String(giro.operacionalCabDia),
    precoArrobaVenda: giro.precoArrobaVenda === null ? '' : String(giro.precoArrobaVenda),
    situacao: giro.situacao,
  };
}

export function giroDoFormulario(formulario: Formulario): Readonly<Record<string, unknown>> {
  return {
    id: formulario.id === '' ? undefined : formulario.id,
    loteId: formulario.loteId === '' ? undefined : formulario.loteId,
    retiroId: formulario.retiroId === '' ? undefined : formulario.retiroId,
    currais: formulario.currais,
    entrada: formulario.entrada,
    saida: formulario.saida === '' ? undefined : formulario.saida,
    cabecas: Number(formulario.cabecas),
    pesoEntradaKg: Number(formulario.pesoEntradaKg.replace(',', '.')),
    pesoSaidaKg: formulario.pesoSaidaKg === '' ? undefined : Number(formulario.pesoSaidaKg.replace(',', '.')),
    nutricaoCabDia: Number(formulario.nutricaoCabDia.replace(',', '.')),
    operacionalCabDia: Number(formulario.operacionalCabDia.replace(',', '.')),
    precoArrobaVenda:
      formulario.precoArrobaVenda === '' ? undefined : Number(formulario.precoArrobaVenda.replace(',', '.')),
    situacao: formulario.situacao,
  };
}
