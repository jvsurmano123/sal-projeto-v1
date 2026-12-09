import type { LinhasDasDistribuicoes } from './distribuicoesDaFazenda.ts';
import { numeroDo } from './lancamentosDoCampo.ts';

function objetoDo(payload: unknown, campo: string): unknown {
  if (typeof payload !== 'object' || payload === null || !(campo in payload)) return null;
  return Reflect.get(payload, campo);
}

export function textoDoPayload(payload: unknown, campo: string): string | null {
  const valor = objetoDo(payload, campo);
  return typeof valor === 'string' ? valor : null;
}

export type ReservatorioDoLancamento = {
  readonly sacosAntes: number | null;
  readonly sacosColocados: number;
  readonly temReservatorio: boolean;
};

export function reservatorioDoLancamento(detalhes: unknown): ReservatorioDoLancamento {
  const reservatorio = objetoDo(detalhes, 'reservatorio');
  const sacosAntes = numeroDo(reservatorio, 'sacosAntes');
  const sacosColocados = numeroDo(reservatorio, 'sacosColocados') ?? 0;
  return { sacosAntes, sacosColocados, temReservatorio: sacosAntes !== null };
}

export type LoteDoLancamento = {
  readonly loteId: string | null;
  readonly nome: string | null;
  readonly cabecas: number | null;
};

export function loteDoLancamento(linhas: LinhasDasDistribuicoes, payload: unknown): LoteDoLancamento {
  const loteId = textoDoPayload(payload, 'loteId');
  const lote = linhas.lotes.find((linha) => linha.id === loteId);
  const composicoes = linhas.composicoes.filter((linha) => linha.lote_id === loteId);
  return {
    loteId,
    nome: lote?.nome ?? null,
    cabecas: composicoes.length === 0 ? null : composicoes.reduce((soma, linha) => soma + linha.cabecas, 0),
  };
}

export type PesoDoLancamento = {
  readonly sacosNoCocho: number;
  readonly sacosNoReservatorio: number;
  readonly pesoDoSacoKg: number | null;
  readonly pesoKg: number | null;
  readonly metaEmGramas: number | null;
};

export function pesoDoLancamento(linhas: LinhasDasDistribuicoes, payload: unknown): PesoDoLancamento {
  const suplementoId = textoDoPayload(payload, 'suplementoId');
  const sacosNoCocho = numeroDo(payload, 'sacos') ?? 0;
  const sacosNoReservatorio = reservatorioDoLancamento(objetoDo(payload, 'detalhes')).sacosColocados;
  const pesoDoSacoKg = linhas.pesos.find((linha) => linha.suplementoId === suplementoId)?.pesoKg ?? null;
  const metaEmGramas = linhas.suplementos.find((linha) => linha.id === suplementoId)?.consumo_referencia_g ?? null;
  return {
    sacosNoCocho,
    sacosNoReservatorio,
    pesoDoSacoKg,
    pesoKg: pesoDoSacoKg === null ? null : (sacosNoCocho + sacosNoReservatorio) * pesoDoSacoKg,
    metaEmGramas,
  };
}
