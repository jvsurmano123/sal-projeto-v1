import type { FatoDoCampo, LinhaDoLote, LoteDoCampo } from '@central/dominio';
import { numero } from '../../componentes/formatos.ts';
import { dataCurta, lerInteiro, lerNumero } from './apoioDoRebanho.ts';

export type PesoDigitado = { readonly peso: string; readonly pesados: string };

export type ValoresDaPesagem = {
  readonly loteId: string;
  readonly digitado: Readonly<Record<string, PesoDigitado>>;
};

export const PESAGEM_INICIAL: ValoresDaPesagem = { loteId: '', digitado: {} };

export const SEM_DIGITAR: PesoDigitado = { peso: '', pesados: '' };

type LinhaPesada = { readonly composicaoId: string; readonly pesoMedioKg: number; readonly animaisPesados: number };

export function ultimaPesagem(linha: LinhaDoLote): string {
  if (linha.pesoMedioKg === null || linha.pesoDia === null) return 'sem pesagem';
  return `última: ${numero(linha.pesoMedioKg, 1)} kg (${dataCurta(linha.pesoDia)})`;
}

function pendenciaDaLinha(linha: LinhaDoLote, { peso, pesados }: PesoDigitado): string | undefined {
  if (lerNumero(peso) === null) return undefined;
  const quantos = lerInteiro(pesados);
  if (quantos === null || quantos <= 0) return 'Informe quantos animais pesou';
  return quantos > linha.cabecas ? 'Animais pesados acima do lote' : undefined;
}

export function linhasComCabecas(lote: LoteDoCampo | undefined): ReadonlyArray<LinhaDoLote> {
  return (lote?.composicao ?? []).filter(({ cabecas }) => cabecas > 0);
}

export function linhasPesadas(lote: LoteDoCampo | undefined, valores: ValoresDaPesagem): ReadonlyArray<LinhaPesada> {
  return linhasComCabecas(lote).flatMap<LinhaPesada>((linha) => {
    const { peso, pesados } = valores.digitado[linha.id] ?? SEM_DIGITAR;
    const pesoMedioKg = lerNumero(peso);
    const animaisPesados = lerInteiro(pesados);
    return pesoMedioKg === null || animaisPesados === null
      ? []
      : [{ composicaoId: linha.id, pesoMedioKg, animaisPesados }];
  });
}

export function oQueFaltaNaPesagem(lote: LoteDoCampo | undefined, valores: ValoresDaPesagem): string | undefined {
  if (lote === undefined) return 'Escolha o lote';
  const pendencia = linhasComCabecas(lote)
    .map((linha) => pendenciaDaLinha(linha, valores.digitado[linha.id] ?? SEM_DIGITAR))
    .find((achada) => achada !== undefined);
  if (pendencia !== undefined) return pendencia;
  return linhasPesadas(lote, valores).length === 0 ? 'Informe o peso de ao menos uma linha' : undefined;
}

export function fatoDaPesagem(lote: LoteDoCampo | undefined, valores: ValoresDaPesagem): FatoDoCampo | null {
  if (lote === undefined) return null;
  return { tipo: 'pesagem', payload: { loteId: lote.id, linhas: linhasPesadas(lote, valores) } };
}
