import type { OperacaoDeAnimaisDaTelaDeRebanho } from '@central/aplicacao';
import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';

export const NOME_DA_PLANILHA_DAS_COMPRAS_E_VENDAS = 'compras-e-vendas.xlsx';

const SEM_PESAGEM = 'sem pesagem';
const SEM_BASE = 'sem base';

export function ordenarOperacoes(
  operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[],
  meses: readonly string[],
): readonly OperacaoDeAnimaisDaTelaDeRebanho[] {
  return [...operacoes].sort((a, b) => meses.indexOf(b.mes) - meses.indexOf(a.mes) || b.data.localeCompare(a.data));
}

export function situacaoDaOperacao(operacao: OperacaoDeAnimaisDaTelaDeRebanho): string {
  return operacao.aprovada === 'sim' ? 'Aprovada' : 'Aguardando aprovação';
}

export function operacoesDoPeriodo(
  operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[],
  ano: string | null,
): readonly OperacaoDeAnimaisDaTelaDeRebanho[] {
  return ano === null ? operacoes : operacoes.filter((operacao) => operacao.ano === ano);
}

type ColunaDaOperacao = {
  readonly titulo: string;
  readonly largura: number;
  readonly reais: 'sim' | 'nao';
  readonly valor: (operacao: OperacaoDeAnimaisDaTelaDeRebanho) => string | number | null;
};

const COLUNAS: readonly ColunaDaOperacao[] = [
  { titulo: 'Data', largura: 12, reais: 'nao', valor: (operacao) => operacao.data },
  { titulo: 'Tipo', largura: 10, reais: 'nao', valor: (operacao) => operacao.tipo },
  { titulo: 'Lote', largura: 18, reais: 'nao', valor: (operacao) => operacao.lote },
  { titulo: 'Cab', largura: 8, reais: 'nao', valor: (operacao) => operacao.cabecas },
  { titulo: 'Peso médio (kg)', largura: 16, reais: 'nao', valor: (operacao) => operacao.pesoMedioKg ?? SEM_PESAGEM },
  { titulo: 'R$/@', largura: 12, reais: 'sim', valor: (operacao) => operacao.precoArroba ?? SEM_BASE },
  { titulo: 'R$/cab', largura: 12, reais: 'sim', valor: (operacao) => operacao.precoPorAnimal ?? SEM_BASE },
  { titulo: 'Frete (R$)', largura: 12, reais: 'sim', valor: (operacao) => operacao.frete },
  { titulo: 'Comissão (R$)', largura: 14, reais: 'sim', valor: (operacao) => operacao.comissao },
  { titulo: 'Documento', largura: 20, reais: 'nao', valor: (operacao) => operacao.documento },
  { titulo: 'Situação', largura: 22, reais: 'nao', valor: situacaoDaOperacao },
];

export function abasDaPlanilhaDasComprasEVendas(
  operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[],
  meses: readonly string[],
  podeVerReais: 'sim' | 'nao',
): ReadonlyArray<AbaDaPlanilha> {
  const colunas = COLUNAS.filter((coluna) => podeVerReais === 'sim' || coluna.reais === 'nao');
  return [
    {
      nome: 'Compras e vendas',
      colunas: colunas.map(({ titulo, largura }) => ({ titulo, largura })),
      linhas: ordenarOperacoes(operacoes, meses).map((operacao) => colunas.map((coluna) => coluna.valor(operacao))),
    },
  ];
}
