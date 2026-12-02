import type { Cabecas } from '../compartilhado/cabecas';
import { marcar } from '../compartilhado/marca';
import { MESES_DO_ANO, type MesDoAno } from '../compartilhado/mesDoAno';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado';
import { QUILOS_DE_PESO_VIVO_POR_ARROBA, type Arrobas } from '../rebanho/arrobas';
import type { OrigemDoPeso, PesoMedio } from '../rebanho/pesoMedio';
import {
  pesoMedioPonderado,
  type ErroDePesoMedioPonderado,
  type ParcelaDoPesoMedio,
  type PesoMedioPonderado,
} from '../rebanho/pesoMedioPonderado';
import type { CurvaDeGanho } from './curvaDeGanho';

export const VERSAO_REGRA_DA_PROJECAO_DE_PESO = 1;

const DIAS_MEDIOS_DO_MES = 30.42;

export type GanhoDoMes = {
  readonly arrobas: Arrobas;
  readonly quilos: number;
  readonly gmdEmQuilosPorDia: number;
};

export type MesDaProjecao =
  | { readonly situacao: 'no_rebanho'; readonly indice: number; readonly mes: MesDoAno; readonly peso: PesoMedio }
  | { readonly situacao: 'saida'; readonly indice: number; readonly mes: MesDoAno; readonly peso: PesoMedio }
  | { readonly situacao: 'saiu'; readonly indice: number; readonly mes: MesDoAno };

export type ProjecaoDePeso = {
  readonly meses: readonly MesDaProjecao[];
  readonly indiceDeSaida: number | null;
};

export type PartidaDaProjecao = {
  readonly pesoInicial: PesoMedio;
  readonly curva: CurvaDeGanho | null;
  readonly mesInicial: MesDoAno;
  readonly quantidadeDeMeses: number;
};

export type ErroDeProjecaoDePeso = { readonly codigo: 'quantidade_de_meses_invalida'; readonly informado: number };

export type LoteProjetado = { readonly cabecas: Cabecas; readonly projecao: ProjecaoDePeso };

export function ganhoDoMes(curva: CurvaDeGanho, mes: MesDoAno): GanhoDoMes {
  const arrobas = curva.ganhoAnualPorCabeca * (curva.distribuicaoMensal[mes - 1] ?? 0);
  const quilos = arrobas * QUILOS_DE_PESO_VIVO_POR_ARROBA;
  return {
    arrobas: marcar<number, 'Arrobas'>(arrobas),
    quilos,
    gmdEmQuilosPorDia: quilos / DIAS_MEDIOS_DO_MES,
  };
}

export function projetarPeso(partida: PartidaDaProjecao): Resultado<ProjecaoDePeso, ErroDeProjecaoDePeso> {
  const { pesoInicial, curva, mesInicial, quantidadeDeMeses } = partida;
  if (!Number.isSafeInteger(quantidadeDeMeses) || quantidadeDeMeses < 1) {
    return falha({ codigo: 'quantidade_de_meses_invalida', informado: quantidadeDeMeses });
  }
  const meses: MesDaProjecao[] = [];
  let quilos = pesoInicial.quilos;
  let indiceDeSaida: number | null = null;
  for (let indice = 0; indice < quantidadeDeMeses; indice += 1) {
    const mes = mesDoCalendario(mesInicial, indice);
    if (indiceDeSaida !== null) {
      meses.push({ situacao: 'saiu', indice, mes });
      continue;
    }
    const peso = pesoProjetado(quilos, pesoInicial.origem);
    if (curva !== null && quilos >= curva.pesoDeSaidaEmQuilos) {
      indiceDeSaida = indice;
      meses.push({ situacao: 'saida', indice, mes, peso });
      continue;
    }
    meses.push({ situacao: 'no_rebanho', indice, mes, peso });
    quilos += curva === null ? 0 : ganhoDoMes(curva, mes).quilos;
  }
  return sucesso({ meses, indiceDeSaida });
}

export function pesoMedioProjetadoNoMes(
  lotes: ReadonlyArray<LoteProjetado>,
  indice: number,
): Resultado<PesoMedioPonderado, ErroDePesoMedioPonderado> {
  const parcelas = lotes.flatMap((lote): ParcelaDoPesoMedio[] => {
    const mes = lote.projecao.meses[indice];
    return mes?.situacao === 'no_rebanho' ? [{ cabecas: lote.cabecas, pesoMedio: mes.peso }] : [];
  });
  return pesoMedioPonderado(parcelas);
}

function mesDoCalendario(mesInicial: MesDoAno, indice: number): MesDoAno {
  return marcar<number, 'MesDoAno'>(((mesInicial - 1 + indice) % MESES_DO_ANO) + 1);
}

function pesoProjetado(quilos: number, origem: OrigemDoPeso): PesoMedio {
  return marcar<{ readonly quilos: number; readonly origem: OrigemDoPeso }, 'PesoMedio'>({ quilos, origem });
}
