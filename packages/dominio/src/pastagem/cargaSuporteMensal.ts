import type { Hectares } from '../compartilhado/hectares.ts';
import { marcar } from '../compartilhado/marca.ts';
import { MESES_DO_ANO, mesDepoisDe, type MesDoAno } from '../compartilhado/mesDoAno.ts';
import type { CalendarioDasEpocas } from '../planejamento/calendarioDasEpocas.ts';
import { emKgPvPorHa, suporteNaEpoca, type SuporteNasEpocas } from './capacidadeDeSuporte.ts';
import {
  classificarLotacao,
  relacaoCargaSuporte,
  type ClassificacaoDeLotacao,
  type RelacaoCargaSuporte,
} from './classificacaoDeLotacao.ts';
import type { Epoca } from './epoca.ts';
import type { FaixasDeLotacao } from './faixasDeLotacao.ts';

export type MesDaCargaSuporte = {
  readonly mes: MesDoAno;
  readonly epoca: Epoca;
  readonly suporteKgPvHa: number;
  readonly cargaKgPvHa: number | null;
  readonly relacao: RelacaoCargaSuporte;
  readonly classificacao: ClassificacaoDeLotacao;
};

export type EntradaDaCargaSuporteMensal = {
  readonly suporte: SuporteNasEpocas;
  readonly calendario: CalendarioDasEpocas;
  readonly areaEfetiva: Hectares;
  readonly pesoVivoPorMes: ReadonlyArray<number | null>;
  readonly faixas: FaixasDeLotacao;
};

const JANEIRO = marcar<number, 'MesDoAno'>(1);

export function cargaSuporteMensal(entrada: EntradaDaCargaSuporteMensal): ReadonlyArray<MesDaCargaSuporte> {
  return Array.from({ length: MESES_DO_ANO }, (_, indice) => mesDaCarga(entrada, indice + 1));
}

function mesDaCarga(
  { suporte, calendario, areaEfetiva, pesoVivoPorMes, faixas }: EntradaDaCargaSuporteMensal,
  mes: number,
): MesDaCargaSuporte {
  const mesDoAno = mesDepoisDe(JANEIRO, mes - 1);
  const epoca = calendario.epocas.aguas.meses.includes(mesDoAno) ? 'aguas' : 'seca';
  const suporteDaEpoca = suporteNaEpoca(suporte, epoca);
  const carga = cargaDoMes(pesoVivoPorMes[mes - 1] ?? null, areaEfetiva);
  const relacao =
    carga === null ? { situacao: 'sem_suporte' as const } : relacaoCargaSuporte(emKgPvPorHa(carga), suporteDaEpoca);
  return {
    mes: mesDoAno,
    epoca,
    suporteKgPvHa: suporteDaEpoca,
    cargaKgPvHa: carga,
    relacao,
    classificacao: classificarLotacao(relacao, faixas),
  };
}

function cargaDoMes(pesoVivoKg: number | null, areaEfetiva: Hectares): number | null {
  if (pesoVivoKg === null) return 0;
  if (areaEfetiva === 0) return null;
  return pesoVivoKg / areaEfetiva;
}
