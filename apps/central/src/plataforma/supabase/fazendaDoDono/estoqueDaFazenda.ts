import type { DadosDosSaldosDaTelaDeEstoque, InsumoDoSaldoDaTelaDeEstoque } from '@central/aplicacao';
import { desembolsoMensal } from '@central/dominio';
import type {
  CompraPrevista,
  EstoqueDaFazenda,
  SaldoDeEstoque,
} from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import type { InsumoProjetado, ProjecaoDeInsumos } from '../nucleo/calculoDaProjecaoDeInsumos.ts';
import { mesesVisiveis, rotuloDoMes, textoDoPan, urgenciaDaCompra } from '../nucleo/necessidadesDaProjecao.ts';
import { diaCurto, diasEntre } from './formatos.ts';

const PALAVRA_DA_UNIDADE: Readonly<Record<InsumoDoSaldoDaTelaDeEstoque['unidade'], string>> = { kg: 'kg', sc: 'sacos' };
const URGENCIA_DO_DONO = { danger: 'danger', warning: 'warning', ok: 'neutro' } as const;
const TEXTO_DO_REBANHO: Readonly<Record<ProjecaoDeInsumos['rebanho'], string>> = {
  projetado: 'rebanho projetado',
  planejado: 'rebanho planejado do PAN',
  sem_rebanho: 'sem rebanho',
};

function saldoDoInsumo(insumo: InsumoDoSaldoDaTelaDeEstoque, podeVerReais: 'sim' | 'nao'): SaldoDeEstoque {
  const abaixo = insumo.minimo > 0 && insumo.saldo < insumo.minimo;
  return {
    id: insumo.id,
    insumo: insumo.nome,
    deposito: insumo.tipo === 'insumo' ? 'insumo' : 'suplemento',
    saldo: `${insumo.saldo.toLocaleString('pt-BR')} ${PALAVRA_DA_UNIDADE[insumo.unidade]}`,
    usoPorDia: null,
    diasRestantes: insumo.duraDias,
    duracaoEmTexto: abaixo ? 'abaixo do mínimo' : 'sem base',
    urgencia: abaixo ? 'danger' : 'neutro',
    custoMedio: podeVerReais === 'sim' ? insumo.custoMedio : null,
    unidadeDoCusto: insumo.custoPor,
    ultimaEntrada: 'sem registro',
  };
}

function faltaNoAno(insumo: InsumoProjetado, meses: ReadonlyArray<number>): number {
  const necessidade = meses.reduce((soma, mes) => soma + (insumo.necessidadeKg[mes] ?? 0), 0);
  return Math.max(necessidade - ((insumo.saldoKg ?? 0) - insumo.estoqueSegurancaKg), 0);
}

function compraPrevista(insumo: InsumoProjetado, projecao: ProjecaoDeInsumos): CompraPrevista[] {
  const { compra } = insumo;
  if (compra.situacao !== 'compra') return [];
  const meses = mesesVisiveis(projecao);
  const falta = faltaNoAno(insumo, meses);
  const ultimoMes = rotuloDoMes(meses.at(-1) ?? projecao.mesAtual);
  return [
    {
      id: insumo.id,
      insumo: insumo.nome,
      dataLimite: diaCurto(compra.comprarAte),
      urgencia: URGENCIA_DO_DONO[urgenciaDaCompra(compra.comprarAte, projecao.hoje)],
      quantidade: `≈ ${Math.round(falta).toLocaleString('pt-BR')} kg até ${ultimoMes}`,
      custoEstimado: projecao.reais === 'sim' ? (desembolsoMensal([falta], insumo.precoKg)[0] ?? null) : null,
      diasQueDura: Math.max(diasEntre(projecao.hoje, compra.furaEm), 0),
    },
  ];
}

function dataDaCompra(insumo: InsumoProjetado): string {
  return insumo.compra.situacao === 'compra' ? insumo.compra.comprarAte : '';
}

function comprasDaProjecao(projecao: ProjecaoDeInsumos): ReadonlyArray<CompraPrevista> {
  return [...projecao.insumos]
    .sort((a, b) => dataDaCompra(a).localeCompare(dataDaCompra(b)))
    .flatMap((insumo) => compraPrevista(insumo, projecao));
}

function desembolsoDoPeriodo(projecao: ProjecaoDeInsumos): number | null {
  if (projecao.reais === 'nao') return null;
  const meses = mesesVisiveis(projecao);
  const valores = projecao.insumos.flatMap((insumo) => meses.map((mes) => insumo.desembolso[mes] ?? null));
  const conhecidos = valores.filter((valor): valor is number => valor !== null);
  return conhecidos.length === 0 ? null : conhecidos.reduce((soma, valor) => soma + valor, 0);
}

function periodoDaProjecao(projecao: ProjecaoDeInsumos): string {
  const meses = mesesVisiveis(projecao);
  return `${rotuloDoMes(meses[0] ?? projecao.mesAtual)}–${rotuloDoMes(meses.at(-1) ?? projecao.mesAtual)}`;
}

export function estoqueDaFazenda(saldos: DadosDosSaldosDaTelaDeEstoque, projecao: ProjecaoDeInsumos): EstoqueDaFazenda {
  return {
    projecao: `${textoDoPan(projecao)} · ${TEXTO_DO_REBANHO[projecao.rebanho]}`,
    desembolsoPeriodo: periodoDaProjecao(projecao),
    desembolsoEstimado: desembolsoDoPeriodo(projecao),
    compras: comprasDaProjecao(projecao),
    saldos: saldos.insumos.map((insumo) => saldoDoInsumo(insumo, saldos.podeVerReais)),
  };
}
