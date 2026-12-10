import type { Cabecas } from '../compartilhado/cabecas.ts';
import { marcar } from '../compartilhado/marca.ts';
import type { MesDoAno } from '../compartilhado/mesDoAno.ts';
import { KG_POR_UA } from '../compartilhado/unidadeAnimal.ts';
import type { CategoriaAnimal, TabelaDeUaDeReferencia } from '../rebanho/categoriaAnimal.ts';
import type { OrigemDoPeso, PesoMedio } from '../rebanho/pesoMedio.ts';

export type EntradaDoPlanoTatico = {
  readonly mesDeEntrada: MesDoAno;
  readonly cabecas: Cabecas;
  readonly categoria?: CategoriaAnimal;
  readonly pesoMedio?: PesoMedio;
};

export type PlanoTaticoNoMes = 'sem_entrada' | 'informado' | 'estimado' | 'sem_base';

export type PesoDoMes = { readonly cabecas: number; readonly quilos: number; readonly origem: OrigemDoPeso };

export type PesosDosLotes = ReadonlyArray<ReadonlyMap<MesDoAno, PesoDoMes>>;

export type DemandaDoPlanoNoMes = { readonly kgMs: number; readonly origem: PlanoTaticoNoMes };

export type EntradaDaDemandaDoPlano = {
  readonly entradas: ReadonlyArray<EntradaDoPlanoTatico>;
  readonly mes: MesDoAno;
  readonly tabelaDeUa: TabelaDeUaDeReferencia;
  readonly pesosDosLotes: PesosDosLotes;
  readonly consumoDoPesoVivo: number;
  readonly diasPorMes: number;
};

const GRAVIDADE: Readonly<Record<PlanoTaticoNoMes, number>> = {
  sem_entrada: 0,
  informado: 1,
  estimado: 2,
  sem_base: 3,
};

type PesoDaEntrada = { readonly quilos: number; readonly origem: 'informado' | 'estimado' } | null;

export function pesoDeReferencia(categoria: CategoriaAnimal, tabelaDeUa: TabelaDeUaDeReferencia): PesoMedio {
  return marcar<{ readonly quilos: number; readonly origem: OrigemDoPeso }, 'PesoMedio'>({
    quilos: tabelaDeUa[categoria] * KG_POR_UA,
    origem: 'estimado',
  });
}

export function pesoMedioDoRebanhoNoMes(pesosDosLotes: PesosDosLotes, mes: MesDoAno): number | null {
  const doMes = pesosDosLotes.flatMap((pesos) => {
    const peso = pesos.get(mes);
    return peso === undefined || peso.cabecas === 0 ? [] : [peso];
  });
  const cabecas = doMes.reduce((soma, peso) => soma + peso.cabecas, 0);
  if (cabecas === 0) return null;
  return doMes.reduce((soma, peso) => soma + peso.cabecas * peso.quilos, 0) / cabecas;
}

function pesoDaEntrada(
  entrada: EntradaDoPlanoTatico,
  tabelaDeUa: TabelaDeUaDeReferencia,
  pesosDosLotes: PesosDosLotes,
): PesoDaEntrada {
  if (entrada.pesoMedio !== undefined) return { quilos: entrada.pesoMedio.quilos, origem: 'informado' };
  if (entrada.categoria !== undefined) {
    return { quilos: pesoDeReferencia(entrada.categoria, tabelaDeUa).quilos, origem: 'informado' };
  }
  const media = pesoMedioDoRebanhoNoMes(pesosDosLotes, entrada.mesDeEntrada);
  return media === null ? null : { quilos: media, origem: 'estimado' };
}

export function demandaDoPlanoTaticoNoMes(entrada: EntradaDaDemandaDoPlano): DemandaDoPlanoNoMes {
  const vigentes = entrada.entradas.filter((plano) => entrada.mes >= plano.mesDeEntrada);
  return vigentes.reduce<DemandaDoPlanoNoMes>(
    (acumulado, plano) => {
      const peso = pesoDaEntrada(plano, entrada.tabelaDeUa, entrada.pesosDosLotes);
      const origem: PlanoTaticoNoMes = peso === null ? 'sem_base' : peso.origem;
      const kgMs = peso === null ? 0 : plano.cabecas * peso.quilos * entrada.consumoDoPesoVivo * entrada.diasPorMes;
      return {
        kgMs: acumulado.kgMs - kgMs,
        origem: GRAVIDADE[origem] > GRAVIDADE[acumulado.origem] ? origem : acumulado.origem,
      };
    },
    { kgMs: 0, origem: 'sem_entrada' },
  );
}
