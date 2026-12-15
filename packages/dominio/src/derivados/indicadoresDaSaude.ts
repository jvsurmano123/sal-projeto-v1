import { faixasDaLogica, realizadoMensal, semaforoDaMeta } from '../gestao/metas.ts';
import type { IndicadorRealizado } from './componentesDaSaude.ts';
import type { AreaDaSaude, AreasDaSaude, EstadoDaArea, FaixasDaSaude } from './saude.ts';
import { areasDosIndicadores } from './saude.ts';

export const PESO_DO_INDICADOR_NA_SAUDE = 1;

export const AREA_DO_INDICADOR_DE_META: Readonly<Record<string, AreaDaSaude>> = {
  gmd: 'rebanho',
  mortalidade: 'rebanho',
  consumo: 'nutricao',
  lotacao: 'pastagem',
};

export type IndicadorDeMetaParaSaude = {
  readonly id: string;
  readonly logica: string;
  readonly meta: number | null;
  readonly realizado: ReadonlyArray<number | null>;
};

function indicadorDaSaude(indicador: IndicadorDeMetaParaSaude): ReadonlyArray<IndicadorRealizado> {
  const area = AREA_DO_INDICADOR_DE_META[indicador.id];
  if (area === undefined) return [];
  const { estado } = semaforoDaMeta({
    realizado: realizadoMensal(indicador.realizado).acumulado,
    meta: indicador.meta,
    faixas: faixasDaLogica(indicador.logica),
    logica: indicador.logica,
  });
  if (estado === 'estimated') return [];
  return [{ area, estado, peso: PESO_DO_INDICADOR_NA_SAUDE }];
}

export function indicadoresDaSaude(
  indicadores: ReadonlyArray<IndicadorDeMetaParaSaude>,
): ReadonlyArray<IndicadorRealizado> {
  return indicadores.flatMap(indicadorDaSaude);
}

function estadoDaRotina(nota: number | undefined, faixas: FaixasDaSaude): EstadoDaArea {
  if (nota === undefined) return 'sem_base';
  if (nota >= faixas.verde) return 'verde';
  if (nota >= faixas.amarelo) return 'amarelo';
  return 'vermelho';
}

export function areasDaSaude(
  indicadores: ReadonlyArray<IndicadorRealizado>,
  notaDaRotina: number | undefined,
  faixas: FaixasDaSaude,
): AreasDaSaude {
  return { ...areasDosIndicadores(indicadores), rotina: estadoDaRotina(notaDaRotina, faixas) };
}
