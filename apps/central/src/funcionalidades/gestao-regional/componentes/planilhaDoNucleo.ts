import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';
import type { AgrupamentoDoNucleo, NucleoDaRegiaoDeExemplo } from '../tipos.ts';
import { totaisPorMes } from './TabelaDoNucleo.tsx';

const ABAS: ReadonlyArray<{ readonly agrupamento: AgrupamentoDoNucleo; readonly nome: string; readonly coluna: string }> =
  [
    { agrupamento: 'nucleo', nome: 'Por núcleo', coluna: 'Núcleo' },
    { agrupamento: 'consultor', nome: 'Por consultor', coluna: 'Consultor' },
    { agrupamento: 'cliente', nome: 'Por cliente', coluna: 'Cliente' },
    { agrupamento: 'regiao', nome: 'Por região', coluna: 'Região' },
  ];

const ROTULO_DA_EPOCA = { aguas: 'águas', seca: 'seca' } as const;

function soma(valores: ReadonlyArray<number>): number {
  return valores.reduce((total, valor) => total + valor, 0);
}

function abaDoAgrupamento(
  nucleo: NucleoDaRegiaoDeExemplo,
  aba: (typeof ABAS)[number],
): AbaDaPlanilha {
  const linhas = nucleo.agrupamentos[aba.agrupamento];
  const totais = totaisPorMes(linhas, nucleo.meses.length);
  return {
    nome: aba.nome,
    colunas: [
      { titulo: aba.coluna, largura: 30 },
      { titulo: 'Detalhe', largura: 30 },
      ...nucleo.meses.map((mes) => ({ titulo: `${mes} (t)`, largura: 10 })),
      { titulo: 'Total (t)', largura: 12 },
    ],
    linhas: [
      ...linhas.map((linha) => [linha.nome, linha.detalhe, ...linha.toneladas, soma(linha.toneladas)]),
      ['Total', '', ...totais, soma(totais)],
    ],
  };
}

export function abasDaPlanilhaDoNucleo(nucleo: NucleoDaRegiaoDeExemplo): ReadonlyArray<AbaDaPlanilha> {
  return [
    {
      nome: 'Resumo',
      colunas: [
        { titulo: 'Indicador', largura: 30 },
        { titulo: 'Valor', largura: 40 },
      ],
      linhas: [
        ['Região', nucleo.regiao],
        ['Janela', nucleo.janela],
        ['Unidade', 'toneladas'],
        ['Base', 'Só previsão: soma da demanda de núcleo dos PANs publicados'],
        ['Clientes sem plano (não somam)', nucleo.clientesSemPlano],
        ...nucleo.meses.map((mes, indice) => [
          `Época de ${mes}`,
          ROTULO_DA_EPOCA[nucleo.epocas[indice] ?? 'aguas'],
        ]),
      ],
    },
    ...ABAS.map((aba) => abaDoAgrupamento(nucleo, aba)),
  ];
}
