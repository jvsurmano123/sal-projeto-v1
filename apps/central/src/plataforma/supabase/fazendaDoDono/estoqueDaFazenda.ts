import type { DadosDosSaldosDaTelaDeEstoque, InsumoDoSaldoDaTelaDeEstoque } from '@central/aplicacao';
import type { EstoqueDaFazenda, SaldoDeEstoque } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';

const PALAVRA_DA_UNIDADE: Readonly<Record<InsumoDoSaldoDaTelaDeEstoque['unidade'], string>> = { kg: 'kg', sc: 'sacos' };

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

export function estoqueDaFazenda(saldos: DadosDosSaldosDaTelaDeEstoque): EstoqueDaFazenda {
  return {
    projecao: 'sem projeção de consumo',
    desembolsoPeriodo: 'previsto',
    desembolsoEstimado: null,
    compras: [],
    saldos: saldos.insumos.map((insumo) => saldoDoInsumo(insumo, saldos.podeVerReais)),
  };
}
