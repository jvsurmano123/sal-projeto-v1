import type { Cabecas } from '../compartilhado/cabecas.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { marcar } from '../compartilhado/marca.ts';
import { MESES_DO_ANO, mesDepoisDe, type MesDoAno } from '../compartilhado/mesDoAno.ts';
import { KG_POR_UA } from '../compartilhado/unidadeAnimal.ts';
import { suporteNaEpoca } from '../pastagem/capacidadeDeSuporte.ts';
import type { Epoca } from '../pastagem/epoca.ts';
import { estaVedadoNoDia } from '../pastagem/vedacao.ts';
import type { CategoriaAnimal, TabelaDeUaDeReferencia } from '../rebanho/categoriaAnimal.ts';
import type { OrigemDoPeso, PesoMedio } from '../rebanho/pesoMedio.ts';
import type { CalendarioDasEpocas, EpocaDoCalendario } from './calendarioDasEpocas.ts';
import { projetarPeso } from './projecaoDePeso.ts';
import type { LoteNoBalanco, ManejoDoBalanco, PastoNoBalanco, SilagemDoDeficit } from './balancoForrageiro.ts';

export const VERSAO_REGRA_DO_BALANCO_MENSAL = 1;

const QUILOS_POR_TONELADA = 1000;
const INICIO_DO_MES = 5;
const DIGITOS_DO_MES = 2;
const FIM_DO_MES = 7;
const JANEIRO = marcar<number, 'MesDoAno'>(1);

export type UsoDoMesDaArea = 'pastejo' | 'lavoura' | 'livre';

export type AreaIntegradaNoBalanco = {
  readonly areaHa: number;
  readonly kgMsPorHa: number;
  readonly meses: ReadonlyArray<UsoDoMesDaArea>;
};

export type EntradaDoPlanoTatico = {
  readonly mesDeEntrada: MesDoAno;
  readonly cabecas: Cabecas;
  readonly categoria: CategoriaAnimal;
  readonly pesoMedio?: PesoMedio;
};

export type MesDoBalancoMensal = {
  readonly mes: MesDoAno;
  readonly epoca: Epoca;
  readonly ofertaDosPastosKgMs: number;
  readonly ofertaDasAreasKgMs: number;
  readonly demandaDosLotesKgMs: number;
  readonly demandaDoPlanoTaticoKgMs: number;
  readonly ofertaEmKgMs: number;
  readonly demandaEmKgMs: number;
  readonly saldoEmKgMs: number;
  readonly silagem: SilagemDoDeficit | null;
};

export type BalancoForrageiroMensal = ReadonlyArray<MesDoBalancoMensal>;

export type EntradaDoBalancoMensal = {
  readonly calendario: CalendarioDasEpocas;
  readonly manejo: ManejoDoBalanco;
  readonly pastos: ReadonlyArray<PastoNoBalanco>;
  readonly lotes: ReadonlyArray<LoteNoBalanco>;
  readonly areasIntegradas: ReadonlyArray<AreaIntegradaNoBalanco>;
  readonly entradasDoPlanoTatico: ReadonlyArray<EntradaDoPlanoTatico>;
  readonly tabelaDeUa: TabelaDeUaDeReferencia;
};

type PesoDoMes = { readonly cabecas: number; readonly quilos: number; readonly origem: OrigemDoPeso };

type PesosDosLotes = ReadonlyArray<ReadonlyMap<MesDoAno, PesoDoMes>>;

type OfertaDoMes = { readonly dosPastos: number; readonly dasAreas: number };

type DemandaDoMes = { readonly dosLotes: number; readonly doPlanoTatico: number };

export function balancoForrageiroMensal(entrada: EntradaDoBalancoMensal): BalancoForrageiroMensal {
  const pesosDosLotes = entrada.lotes
    .filter((lote) => lote.cabecas > 0)
    .map((lote) => pesoVivoDoLoteNosMeses(lote, entrada.tabelaDeUa));
  return Array.from({ length: MESES_DO_ANO }, (_, indice) =>
    mesDoBalanco(mesDepoisDe(JANEIRO, indice), entrada, pesosDosLotes),
  );
}

export function pesoVivoDosLotesPorMes(
  lotes: ReadonlyArray<LoteNoBalanco>,
  tabelaDeUa: TabelaDeUaDeReferencia,
): ReadonlyArray<number | null> {
  const pesos = lotes.filter((lote) => lote.cabecas > 0).map((lote) => pesoVivoDoLoteNosMeses(lote, tabelaDeUa));
  return Array.from({ length: MESES_DO_ANO }, (_, indice) => {
    const mes = mesDepoisDe(JANEIRO, indice);
    const doMes = pesos.flatMap((doLote) => {
      const peso = doLote.get(mes);
      return peso === undefined ? [] : [peso.cabecas * peso.quilos];
    });
    return doMes.length === 0 ? null : doMes.reduce((soma, quilos) => soma + quilos, 0);
  });
}

function mesDoBalanco(
  mes: MesDoAno,
  entrada: EntradaDoBalancoMensal,
  pesosDosLotes: PesosDosLotes,
): MesDoBalancoMensal {
  const epoca: Epoca = entrada.calendario.epocas.aguas.meses.includes(mes) ? 'aguas' : 'seca';
  const epocaDoCalendario = entrada.calendario.epocas[epoca];
  const oferta = ofertaDoMes({ entrada, mes, epoca, epocaDoCalendario });
  const demanda = demandaDoMes({ entrada, mes, epocaDoCalendario, pesosDosLotes });
  return montarMes({ mes, epoca, oferta, demanda, manejo: entrada.manejo });
}

type OfertaDoMesDaEntrada = {
  readonly entrada: EntradaDoBalancoMensal;
  readonly mes: MesDoAno;
  readonly epoca: Epoca;
  readonly epocaDoCalendario: EpocaDoCalendario;
};

function ofertaDoMes({ entrada, mes, epoca, epocaDoCalendario }: OfertaDoMesDaEntrada): OfertaDoMes {
  return {
    dosPastos: entrada.pastos.reduce(
      (soma, pasto) =>
        soma +
        ofertaDoPastoNoMes({
          pasto,
          mes,
          epoca,
          epocaDoCalendario,
          consumoDoPesoVivo: entrada.manejo.consumoDoPesoVivo,
        }),
      0,
    ),
    dasAreas: entrada.areasIntegradas.reduce((soma, area) => soma + ofertaDaAreaNoMes(area, mes), 0),
  };
}

type DemandaDoMesDaEntrada = {
  readonly entrada: EntradaDoBalancoMensal;
  readonly mes: MesDoAno;
  readonly epocaDoCalendario: EpocaDoCalendario;
  readonly pesosDosLotes: PesosDosLotes;
};

function demandaDoMes({ entrada, mes, epocaDoCalendario, pesosDosLotes }: DemandaDoMesDaEntrada): DemandaDoMes {
  const diasPorMes = epocaDoCalendario.diasPorMes;
  const consumo = entrada.manejo.consumoDoPesoVivo;
  return {
    dosLotes: pesosDosLotes.reduce(
      (soma, pesos) => soma + demandaDoLoteNoMes({ pesos, mes, consumoDoPesoVivo: consumo, diasPorMes }),
      0,
    ),
    doPlanoTatico: entrada.entradasDoPlanoTatico.reduce(
      (soma, plano) =>
        soma -
        demandaDaEntradaDoPlano({
          entrada: plano,
          mes,
          tabelaDeUa: entrada.tabelaDeUa,
          consumoDoPesoVivo: consumo,
          diasPorMes,
        }),
      0,
    ),
  };
}

type PartesDoMes = {
  readonly mes: MesDoAno;
  readonly epoca: Epoca;
  readonly oferta: OfertaDoMes;
  readonly demanda: DemandaDoMes;
  readonly manejo: ManejoDoBalanco;
};

function montarMes({ mes, epoca, oferta, demanda, manejo }: PartesDoMes): MesDoBalancoMensal {
  const ofertaEmKgMs = oferta.dosPastos + oferta.dasAreas;
  const demandaEmKgMs = Math.max(0, demanda.dosLotes + demanda.doPlanoTatico);
  const saldoEmKgMs = ofertaEmKgMs - demandaEmKgMs;
  return {
    mes,
    epoca,
    ofertaDosPastosKgMs: oferta.dosPastos,
    ofertaDasAreasKgMs: oferta.dasAreas,
    demandaDosLotesKgMs: demanda.dosLotes,
    demandaDoPlanoTaticoKgMs: demanda.doPlanoTatico,
    ofertaEmKgMs,
    demandaEmKgMs,
    saldoEmKgMs,
    silagem: silagemDoSaldo(saldoEmKgMs, manejo),
  };
}

type OfertaDoPasto = {
  readonly pasto: PastoNoBalanco;
  readonly mes: MesDoAno;
  readonly epoca: Epoca;
  readonly epocaDoCalendario: EpocaDoCalendario;
  readonly consumoDoPesoVivo: number;
};

function ofertaDoPastoNoMes({ pasto, mes, epoca, epocaDoCalendario, consumoDoPesoVivo }: OfertaDoPasto): number {
  const diasLivres = diasLivresNoMes(pasto, mes, epocaDoCalendario);
  if (diasLivres === 0) return 0;
  const suporte = suporteNaEpoca(pasto.suporte, epoca);
  return (
    suporte *
    pasto.areaEfetiva *
    consumoDoPesoVivo *
    epocaDoCalendario.diasDaEpoca *
    (diasLivres / epocaDoCalendario.diasDeCalendario.length)
  );
}

function ofertaDaAreaNoMes(area: AreaIntegradaNoBalanco, mes: MesDoAno): number {
  return area.meses[mes - 1] === 'pastejo' ? area.areaHa * area.kgMsPorHa : 0;
}

type DemandaDoLote = {
  readonly pesos: ReadonlyMap<MesDoAno, PesoDoMes>;
  readonly mes: MesDoAno;
  readonly consumoDoPesoVivo: number;
  readonly diasPorMes: number;
};

function demandaDoLoteNoMes({ pesos, mes, consumoDoPesoVivo, diasPorMes }: DemandaDoLote): number {
  const doMes = pesos.get(mes);
  if (doMes === undefined) return 0;
  return doMes.cabecas * doMes.quilos * consumoDoPesoVivo * diasPorMes;
}

type DemandaDoPlano = {
  readonly entrada: EntradaDoPlanoTatico;
  readonly mes: MesDoAno;
  readonly tabelaDeUa: TabelaDeUaDeReferencia;
  readonly consumoDoPesoVivo: number;
  readonly diasPorMes: number;
};

function demandaDaEntradaDoPlano({ entrada, mes, tabelaDeUa, consumoDoPesoVivo, diasPorMes }: DemandaDoPlano): number {
  if (mes < entrada.mesDeEntrada) return 0;
  const peso = entrada.pesoMedio ?? pesoDeReferencia(entrada.categoria, tabelaDeUa);
  return entrada.cabecas * peso.quilos * consumoDoPesoVivo * diasPorMes;
}

function diasLivresNoMes(pasto: PastoNoBalanco, mes: MesDoAno, epocaDoCalendario: EpocaDoCalendario): number {
  const mesFormatado = String(mes).padStart(DIGITOS_DO_MES, '0');
  const diasDoMes = epocaDoCalendario.diasDeCalendario.filter(
    (dia) => dia.slice(INICIO_DO_MES, FIM_DO_MES) === mesFormatado,
  );
  return diasDoMes.filter((dia) => !estaVedadoNoDia(pasto.vedacoes, dia)).length;
}

function pesoVivoDoLoteNosMeses(
  lote: LoteNoBalanco,
  tabelaDeUa: TabelaDeUaDeReferencia,
): ReadonlyMap<MesDoAno, PesoDoMes> {
  const projecao = projetarPeso({
    pesoInicial: lote.pesoMedio ?? pesoDeReferencia(lote.categoria, tabelaDeUa),
    curva: lote.curva,
    mesInicial: lote.mesInicial,
    quantidadeDeMeses: MESES_DO_ANO - lote.mesInicial + 1,
  });
  if (!projecao.ok) {
    throw new ErroInterno(`Projeção do balanço mensal com meses inválidos: ${String(projecao.erro.informado)}`);
  }
  return new Map(
    projecao.valor.meses.flatMap((noMes) =>
      noMes.situacao === 'no_rebanho'
        ? [[noMes.mes, { cabecas: lote.cabecas, quilos: noMes.peso.quilos, origem: noMes.peso.origem }] as const]
        : [],
    ),
  );
}

function pesoDeReferencia(categoria: CategoriaAnimal, tabelaDeUa: TabelaDeUaDeReferencia): PesoMedio {
  return marcar<{ readonly quilos: number; readonly origem: OrigemDoPeso }, 'PesoMedio'>({
    quilos: tabelaDeUa[categoria] * KG_POR_UA,
    origem: 'estimado',
  });
}

function silagemDoSaldo(saldoEmKgMs: number, manejo: ManejoDoBalanco): SilagemDoDeficit | null {
  if (saldoEmKgMs >= 0) return null;
  const deficitEmKgMs = -saldoEmKgMs;
  const toneladas = deficitEmKgMs / manejo.materiaSecaDaSilagem / QUILOS_POR_TONELADA;
  return { deficitEmKgMs, toneladas, hectares: toneladas / manejo.toneladasDeSilagemPorHectare };
}
