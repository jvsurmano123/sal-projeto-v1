import type { FatoDoCampo, LinhaQueSai, LoteDoCampo } from '@central/dominio';
import { numero } from '../../componentes/formatos.ts';
import { lerNumero, textoOuNulo } from './apoioDoRebanho.ts';
import { linhaAcima, linhasQueSaem, type Digitadas } from './linhasQueSaem.ts';
import { faltaEncurtar } from '../../componentes/limiteDoTexto.ts';

export type TipoDeSaida = 'venda' | 'abate';

export type ValoresDaSaida = {
  readonly loteId: string;
  readonly digitadas: Digitadas;
  readonly vivo: string;
  readonly carcaca: string;
  readonly gta: string;
};

export const SAIDA_INICIAL: ValoresDaSaida = { loteId: '', digitadas: {}, vivo: '', carcaca: '', gta: '' };

export type SituacaoDaSaida = {
  readonly lote: LoteDoCampo | undefined;
  readonly linhas: ReadonlyArray<LinhaQueSai>;
  readonly rendimento: string | null;
  readonly oQueFalta: string | undefined;
};

function pendenciaDoPeso(tipo: TipoDeSaida, valores: ValoresDaSaida): string | undefined {
  const vivo = lerNumero(valores.vivo);
  const carcaca = lerNumero(valores.carcaca);
  if (tipo === 'venda')
    return valores.vivo.trim() !== '' && (vivo === null || vivo <= 0) ? 'Peso vivo inválido' : undefined;
  if (vivo === null || vivo <= 0) return 'Informe o peso vivo';
  if (carcaca === null || carcaca <= 0) return 'Informe o peso da carcaça';
  return carcaca >= vivo ? 'Carcaça precisa ser menor que o peso vivo' : undefined;
}

function oQueFalta(tipo: TipoDeSaida, situacao: Omit<SituacaoDaSaida, 'oQueFalta'>, valores: ValoresDaSaida) {
  if (situacao.lote === undefined) return 'Escolha o lote';
  if (situacao.linhas.length === 0) return 'Informe quantos saíram';
  if (linhaAcima(situacao.lote, valores.digitadas)) return 'Quantidade acima do lote';
  return pendenciaDoPeso(tipo, valores);
}

function rendimentoDoAbate(valores: ValoresDaSaida): string | null {
  const vivo = lerNumero(valores.vivo);
  const carcaca = lerNumero(valores.carcaca);
  if (vivo === null || carcaca === null || vivo <= 0) return null;
  return `${numero((carcaca / vivo) * 100, 1)}%`;
}

export function situacaoDaSaida(
  tipo: TipoDeSaida,
  lotes: ReadonlyArray<LoteDoCampo>,
  valores: ValoresDaSaida,
): SituacaoDaSaida {
  const lote = lotes.find(({ id }) => id === valores.loteId);
  const base = {
    lote,
    linhas: linhasQueSaem(lote, valores.digitadas),
    rendimento: tipo === 'abate' ? rendimentoDoAbate(valores) : null,
  };
  return { ...base, oQueFalta: oQueFalta(tipo, base, valores) ?? faltaEncurtar(valores.gta) };
}

export function fatoDaSaida(tipo: TipoDeSaida, situacao: SituacaoDaSaida, valores: ValoresDaSaida): FatoDoCampo | null {
  if (situacao.lote === undefined) return null;
  const base = { loteId: situacao.lote.id, linhas: situacao.linhas, gta: textoOuNulo(valores.gta) };
  const pesoVivoKg = lerNumero(valores.vivo);
  if (tipo === 'venda') return { tipo: 'venda', payload: { ...base, pesoVivoKg } };
  return {
    tipo: 'abate',
    payload: { ...base, pesoVivoKg: pesoVivoKg ?? 0, pesoCarcacaKg: lerNumero(valores.carcaca) ?? 0 },
  };
}
