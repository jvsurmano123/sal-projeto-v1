import type { DadosDaProjecaoDaTelaDeEstoque, InsumoDaProjecaoDaTelaDeEstoque } from '@central/aplicacao';
import { diaCurto, somarDias } from '../fazendaDoDono/formatos.ts';
import type { InsumoProjetado, ProjecaoDeInsumos } from './calculoDaProjecaoDeInsumos.ts';

const ROTULOS_DOS_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;
const DIAS_PARA_PERIGO = 7;
const DIAS_PARA_ATENCAO = 30;
const QUILOS_POR_TONELADA = 1000;

export type UrgenciaDaCompra = 'ok' | 'warning' | 'danger';

export function urgenciaDaCompra(comprarAte: string, hoje: string): UrgenciaDaCompra {
  if (comprarAte <= somarDias(hoje, DIAS_PARA_PERIGO)) return 'danger';
  return comprarAte <= somarDias(hoje, DIAS_PARA_ATENCAO) ? 'warning' : 'ok';
}

export function mesesVisiveis(projecao: ProjecaoDeInsumos): ReadonlyArray<number> {
  return ROTULOS_DOS_MESES.map((_rotulo, mes) => mes).filter((mes) => mes >= projecao.mesAtual);
}

export function rotuloDoMes(mes: number): string {
  return ROTULOS_DOS_MESES[mes] ?? '';
}

export function textoDoPan(projecao: ProjecaoDeInsumos): string {
  return projecao.pan === 'sim' ? `PAN ${String(projecao.ano)} publicado` : 'sem PAN publicado';
}

function compraDaTela(insumo: InsumoProjetado, hoje: string): InsumoDaProjecaoDaTelaDeEstoque['compra'] {
  const { compra } = insumo;
  switch (compra.situacao) {
    case 'saldo_desconhecido':
      return { situacao: 'saldo_desconhecido', detalhe: 'saldo inicial desconhecido' };
    case 'sem_furo':
      return { situacao: 'sem_furo', detalhe: 'saldo cobre o ano' };
    case 'compra':
      return {
        dataIso: compra.comprarAte,
        rotuloDaData: diaCurto(compra.comprarAte),
        detalhe: `${compra.comprarAte < hoje ? 'atrasado · ' : ''}fura em ${diaCurto(compra.furaEm)}`,
        situacao: urgenciaDaCompra(compra.comprarAte, hoje),
      };
  }
}

function calculoDaTela(
  insumo: InsumoProjetado,
  meses: ReadonlyArray<number>,
): InsumoDaProjecaoDaTelaDeEstoque['calculo'] {
  const { calculo } = insumo;
  if (calculo === null || !meses.includes(calculo.mes)) return null;
  return { mes: rotuloDoMes(calculo.mes), categorias: [...calculo.categorias] };
}

function insumoDaTela(
  insumo: InsumoProjetado,
  meses: ReadonlyArray<number>,
  hoje: string,
): InsumoDaProjecaoDaTelaDeEstoque {
  return {
    id: insumo.id,
    nome: insumo.nome,
    precoPorT: insumo.precoKg === null ? null : insumo.precoKg * QUILOS_POR_TONELADA,
    precoPorKg: insumo.precoKg,
    saldoHojeKg: insumo.saldoKg,
    necessidadeKg: meses.map((mes) => {
      const kg = insumo.necessidadeKg[mes] ?? 0;
      return kg > 0 ? kg : null;
    }),
    desembolso: meses.map((mes) => insumo.desembolso[mes] ?? null),
    compra: compraDaTela(insumo, hoje),
    calculo: calculoDaTela(insumo, meses),
  };
}

export function dadosDaProjecao(projecao: ProjecaoDeInsumos): DadosDaProjecaoDaTelaDeEstoque {
  const meses = mesesVisiveis(projecao);
  return {
    podeVerReais: projecao.reais,
    pan: textoDoPan(projecao),
    prazoDoFornecedorDias: projecao.insumos.reduce((maior, insumo) => Math.max(maior, insumo.prazoEntregaDias), 0),
    meses: meses.map(rotuloDoMes),
    insumos: projecao.insumos.map((insumo) => insumoDaTela(insumo, meses, projecao.hoje)),
    fontesForaDaConta: [...projecao.fontesForaDaConta],
    semConversao: [...projecao.semConversao],
  };
}
