import { quilosDaEntrada, type FatoDoCampo, type InsumoDoCampo, type PacoteDoCampo } from '@central/dominio';
import { quantidadePositiva } from './numeros.ts';

export type ValoresDaEntrada = {
  readonly insumoId: string;
  readonly embalagemId: string | null;
  readonly quantidade: string;
  readonly observacao: string;
};

export type CalculoDaEntrada = {
  readonly insumo: InsumoDoCampo;
  readonly embalagemId: string | null;
  readonly numero: number | null;
  readonly quilos: number | undefined;
};

export function calculoDaEntrada(pacote: PacoteDoCampo, valores: ValoresDaEntrada): CalculoDaEntrada | undefined {
  const insumo = pacote.insumos.find(({ id }) => id === valores.insumoId);
  if (insumo === undefined) return undefined;
  const embalagemId = pacote.embalagens.find(({ id }) => id === valores.embalagemId)?.id ?? null;
  const numero = quantidadePositiva(valores.quantidade);
  const quilos =
    numero === null
      ? undefined
      : quilosDaEntrada(pacote, { insumoId: insumo.id, embalagemId, embalagens: numero, observacao: null });
  return { insumo, embalagemId, numero, quilos };
}

export function fatoDaEntrada(calculo: CalculoDaEntrada, observacao: string): FatoDoCampo | undefined {
  if (calculo.numero === null) return undefined;
  const texto = observacao.trim();
  return {
    tipo: 'estoque_entrada',
    payload: {
      insumoId: calculo.insumo.id,
      embalagemId: calculo.embalagemId,
      embalagens: calculo.numero,
      observacao: texto === '' ? null : texto,
    },
  };
}
