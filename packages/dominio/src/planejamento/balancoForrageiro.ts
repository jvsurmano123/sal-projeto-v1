import type { Cabecas } from '../compartilhado/cabecas';
import { ErroInterno } from '../compartilhado/erroInterno';
import { marcar } from '../compartilhado/marca';
import { MESES_DO_ANO, type MesDoAno } from '../compartilhado/mesDoAno';
import { KG_POR_UA } from '../compartilhado/unidadeAnimal';
import { suporteNaEpoca } from '../pastagem/capacidadeDeSuporte';
import type { Epoca } from '../pastagem/epoca';
import type { PastoNaLotacao } from '../pastagem/lotacao';
import type { ParametrosDeManejo } from '../pastagem/parametrosDeManejo';
import { estaVedadoNoDia } from '../pastagem/vedacao';
import type { CategoriaAnimal, TabelaDeUaDeReferencia } from '../rebanho/categoriaAnimal';
import { origemDaConta, type OrigemDoPeso, type PesoMedio } from '../rebanho/pesoMedio';
import type { CalendarioDasEpocas, EpocaDoCalendario } from './calendarioDasEpocas';
import type { CurvaDeGanho } from './curvaDeGanho';
import { projetarPeso } from './projecaoDePeso';

export const VERSAO_REGRA_DO_BALANCO_FORRAGEIRO = 1;

const QUILOS_POR_TONELADA = 1000;

export type PastoNoBalanco = Pick<PastoNaLotacao, 'areaEfetiva' | 'suporte' | 'vedacoes'>;

export type LoteNoBalanco = {
  readonly cabecas: Cabecas;
  readonly categoria: CategoriaAnimal;
  readonly pesoMedio?: PesoMedio;
  readonly curva: CurvaDeGanho | null;
  readonly mesInicial: MesDoAno;
};

export type ManejoDoBalanco = Pick<
  ParametrosDeManejo,
  'consumoDoPesoVivo' | 'materiaSecaDaSilagem' | 'toneladasDeSilagemPorHectare'
>;

export type EntradaDoBalancoForrageiro = {
  readonly calendario: CalendarioDasEpocas;
  readonly manejo: ManejoDoBalanco;
  readonly pastos: ReadonlyArray<PastoNoBalanco>;
  readonly lotes: ReadonlyArray<LoteNoBalanco>;
  readonly tabelaDeUa: TabelaDeUaDeReferencia;
};

export type SilagemDoDeficit = {
  readonly deficitEmKgMs: number;
  readonly toneladas: number;
  readonly hectares: number;
};

export type BalancoDaEpoca = {
  readonly ofertaEmKgMs: number;
  readonly demandaEmKgMs: number;
  readonly saldoEmKgMs: number;
  readonly origem: OrigemDoPeso;
  readonly silagem: SilagemDoDeficit | null;
};

export type BalancoForrageiro = Readonly<Record<Epoca, BalancoDaEpoca>>;

type PesoVivoNoMes = { readonly mes: MesDoAno; readonly quilos: number; readonly origem: OrigemDoPeso };

export function balancoForrageiroPorEpoca(entrada: EntradaDoBalancoForrageiro): BalancoForrageiro {
  const pesoVivo = entrada.lotes
    .filter((lote) => lote.cabecas > 0)
    .flatMap((lote) => pesoVivoDoLoteNosMeses(lote, entrada.tabelaDeUa));
  return {
    aguas: balancoDaEpoca('aguas', entrada, pesoVivo),
    seca: balancoDaEpoca('seca', entrada, pesoVivo),
  };
}

function balancoDaEpoca(
  epoca: Epoca,
  { calendario, manejo, pastos }: EntradaDoBalancoForrageiro,
  pesoVivo: ReadonlyArray<PesoVivoNoMes>,
): BalancoDaEpoca {
  const epocaDoCalendario = calendario.epocas[epoca];
  const ofertaEmKgMs = pastos.reduce(
    (soma, pasto) => soma + ofertaDoPasto(pasto, epoca, epocaDoCalendario) * manejo.consumoDoPesoVivo,
    0,
  );
  const nosMesesDaEpoca = pesoVivo.filter((noMes) => epocaDoCalendario.meses.includes(noMes.mes));
  const quilosPorMes = nosMesesDaEpoca.reduce((soma, noMes) => soma + noMes.quilos, 0);
  const demandaEmKgMs = quilosPorMes * manejo.consumoDoPesoVivo * epocaDoCalendario.diasPorMes;
  const saldoEmKgMs = ofertaEmKgMs - demandaEmKgMs;
  return {
    ofertaEmKgMs,
    demandaEmKgMs,
    saldoEmKgMs,
    origem: origemDaConta('pesagem', ...nosMesesDaEpoca.map((noMes) => noMes.origem)),
    silagem: silagemDoSaldo(saldoEmKgMs, manejo),
  };
}

function ofertaDoPasto(pasto: PastoNoBalanco, epoca: Epoca, epocaDoCalendario: EpocaDoCalendario): number {
  const pesoVivoSuportado = suporteNaEpoca(pasto.suporte, epoca) * pasto.areaEfetiva;
  return pesoVivoSuportado * epocaDoCalendario.diasDaEpoca * fracaoDeDiasLivres(pasto, epocaDoCalendario);
}

function fracaoDeDiasLivres(pasto: PastoNoBalanco, { diasDeCalendario }: EpocaDoCalendario): number {
  if (pasto.vedacoes.length === 0) {
    return 1;
  }
  const livres = diasDeCalendario.filter((dia) => !estaVedadoNoDia(pasto.vedacoes, dia));
  return livres.length / diasDeCalendario.length;
}

function silagemDoSaldo(saldoEmKgMs: number, manejo: ManejoDoBalanco): SilagemDoDeficit | null {
  if (saldoEmKgMs >= 0) {
    return null;
  }
  const deficitEmKgMs = -saldoEmKgMs;
  const toneladas = deficitEmKgMs / manejo.materiaSecaDaSilagem / QUILOS_POR_TONELADA;
  return { deficitEmKgMs, toneladas, hectares: toneladas / manejo.toneladasDeSilagemPorHectare };
}

function pesoVivoDoLoteNosMeses(lote: LoteNoBalanco, tabelaDeUa: TabelaDeUaDeReferencia): PesoVivoNoMes[] {
  const projecao = projetarPeso({
    pesoInicial: lote.pesoMedio ?? pesoDeReferencia(lote.categoria, tabelaDeUa),
    curva: lote.curva,
    mesInicial: lote.mesInicial,
    quantidadeDeMeses: MESES_DO_ANO - lote.mesInicial + 1,
  });
  if (!projecao.ok) {
    throw new ErroInterno(`Projeção do balanço com meses inválidos: ${String(projecao.erro.informado)}`);
  }
  return projecao.valor.meses.flatMap((noMes) =>
    noMes.situacao === 'no_rebanho'
      ? [{ mes: noMes.mes, quilos: lote.cabecas * noMes.peso.quilos, origem: noMes.peso.origem }]
      : [],
  );
}

function pesoDeReferencia(categoria: CategoriaAnimal, tabelaDeUa: TabelaDeUaDeReferencia): PesoMedio {
  return marcar<{ readonly quilos: number; readonly origem: OrigemDoPeso }, 'PesoMedio'>({
    quilos: tabelaDeUa[categoria] * KG_POR_UA,
    origem: 'estimado',
  });
}
