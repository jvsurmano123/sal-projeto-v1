import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';
import type { EstoqueDaFazenda, UrgenciaDoEstoque } from '../tipos.ts';

const URGENCIA: Readonly<Record<UrgenciaDoEstoque, string>> = {
  danger: 'Crítico',
  warning: 'Atenção',
  neutro: 'Em dia',
};

function resumoDoEstoque(estoque: EstoqueDaFazenda): AbaDaPlanilha {
  return {
    nome: 'Resumo',
    colunas: [
      { titulo: 'Indicador', largura: 30 },
      { titulo: 'Valor', largura: 46 },
    ],
    linhas: [
      ['Projeção', estoque.projecao],
      ['Desembolso do período', estoque.desembolsoPeriodo],
      ['Desembolso estimado (R$)', estoque.desembolsoEstimado],
      ['Itens a comprar', estoque.compras.length],
      ['Saldos', estoque.saldos.length],
    ],
  };
}

function comprasDoEstoque(estoque: EstoqueDaFazenda): AbaDaPlanilha {
  return {
    nome: 'Compras',
    colunas: [
      { titulo: 'Insumo', largura: 28 },
      { titulo: 'Data limite', largura: 14 },
      { titulo: 'Urgência', largura: 12 },
      { titulo: 'Quantidade', largura: 16 },
      { titulo: 'Custo estimado (R$)', largura: 18 },
      { titulo: 'Dias que dura', largura: 14 },
    ],
    linhas: estoque.compras.map((compra) => [
      compra.insumo,
      compra.dataLimite,
      URGENCIA[compra.urgencia],
      compra.quantidade,
      compra.custoEstimado,
      compra.diasQueDura,
    ]),
  };
}

function saldosDoEstoque(estoque: EstoqueDaFazenda): AbaDaPlanilha {
  return {
    nome: 'Saldos',
    colunas: [
      { titulo: 'Insumo', largura: 28 },
      { titulo: 'Depósito', largura: 18 },
      { titulo: 'Saldo', largura: 16 },
      { titulo: 'Uso por dia', largura: 14 },
      { titulo: 'Dias restantes', largura: 14 },
      { titulo: 'Duração', largura: 18 },
      { titulo: 'Urgência', largura: 12 },
      { titulo: 'Custo médio', largura: 16 },
      { titulo: 'Última entrada', largura: 16 },
    ],
    linhas: estoque.saldos.map((saldo) => [
      saldo.insumo,
      saldo.deposito,
      saldo.saldo,
      saldo.usoPorDia,
      saldo.diasRestantes,
      saldo.duracaoEmTexto,
      URGENCIA[saldo.urgencia],
      saldo.custoMedio === null ? null : `${saldo.custoMedio.toFixed(2)} ${saldo.unidadeDoCusto}`,
      saldo.ultimaEntrada,
    ]),
  };
}

export function abasDaPlanilhaDoEstoque(estoque: EstoqueDaFazenda): ReadonlyArray<AbaDaPlanilha> {
  return [resumoDoEstoque(estoque), comprasDoEstoque(estoque), saldosDoEstoque(estoque)];
}

export const NOME_DA_PLANILHA_DO_ESTOQUE = 'estoque-e-compras.xlsx';
