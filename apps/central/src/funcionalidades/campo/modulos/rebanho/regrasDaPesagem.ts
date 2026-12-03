import type { FatoDoCampo, LinhaDoLote, LoteDoCampo } from '@central/dominio';
import { numero } from '../../componentes/formatos.ts';
import { lerInteiro, lerNumero, mesCurto } from './apoioDoRebanho.ts';

export type PesoDigitado = { readonly peso: string };

export type ValoresDaPesagem = {
  readonly loteId: string;
  readonly digitado: Readonly<Record<string, PesoDigitado>>;
  readonly pesados: string;
};

export const PESAGEM_INICIAL: ValoresDaPesagem = { loteId: '', digitado: {}, pesados: '' };

export const SEM_DIGITAR: PesoDigitado = { peso: '' };

type LinhaPesada = { readonly composicaoId: string; readonly pesoMedioKg: number; readonly animaisPesados: number };

function pesoSemCasasVazias(peso: number): string {
  return numero(peso, Number.isInteger(peso) ? 0 : 1);
}

export function ultimaPesagem(linha: LinhaDoLote): string {
  if (linha.pesoMedioKg === null || linha.pesoDia === null) return 'sem pesagem';
  return `última: ${pesoSemCasasVazias(linha.pesoMedioKg)} kg (${mesCurto(linha.pesoDia)})`;
}

export function linhasComCabecas(lote: LoteDoCampo | undefined): ReadonlyArray<LinhaDoLote> {
  return (lote?.composicao ?? []).filter(({ cabecas }) => cabecas > 0);
}

function linhasComPeso(lote: LoteDoCampo | undefined, valores: ValoresDaPesagem): ReadonlyArray<LinhaDoLote> {
  return linhasComCabecas(lote).filter((linha) => lerNumero((valores.digitado[linha.id] ?? SEM_DIGITAR).peso) !== null);
}

export function linhasPesadas(lote: LoteDoCampo | undefined, valores: ValoresDaPesagem): ReadonlyArray<LinhaPesada> {
  const animaisPesados = lerInteiro(valores.pesados);
  if (animaisPesados === null) return [];
  return linhasComPeso(lote, valores).flatMap<LinhaPesada>((linha) => {
    const pesoMedioKg = lerNumero((valores.digitado[linha.id] ?? SEM_DIGITAR).peso);
    return pesoMedioKg === null ? [] : [{ composicaoId: linha.id, pesoMedioKg, animaisPesados }];
  });
}

export function oQueFaltaNaPesagem(lote: LoteDoCampo | undefined, valores: ValoresDaPesagem): string | undefined {
  if (lote === undefined) return 'Escolha o lote';
  const comPeso = linhasComPeso(lote, valores);
  if (comPeso.length === 0) return 'Informe o peso de ao menos uma linha';
  const quantos = lerInteiro(valores.pesados);
  if (quantos === null || quantos <= 0) return 'Informe quantos animais pesou';
  return comPeso.some((linha) => quantos > linha.cabecas) ? 'Animais pesados acima do lote' : undefined;
}

export function fatoDaPesagem(lote: LoteDoCampo | undefined, valores: ValoresDaPesagem): FatoDoCampo | null {
  if (lote === undefined) return null;
  return { tipo: 'pesagem', payload: { loteId: lote.id, linhas: linhasPesadas(lote, valores) } };
}
