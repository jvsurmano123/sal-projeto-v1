import type { RevisaoDeSincronizacao } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';

export const REVISOES: ReadonlyArray<RevisaoDeSincronizacao> = [
  {
    id: 'r1',
    titulo: 'Lote G-12 · transferência × mortes',
    quando: '27/11',
    detalhe: null,
    tituloDaPrevia: 'Lote G-12 · Garrotes',
    antesValor: '86 cabeças',
    antesLocal: 'no pasto Barreiro 3',
    ladoA: {
      rotulo: 'A · celular do Zé Carlos',
      valor: 'Transferência de 86 cab → Sede 5',
      quando: 'Feito 27/11 às 07:40 · sem sinal · enviado 28/11 18:02',
    },
    ladoB: {
      rotulo: 'B · celular do Tião',
      valor: '3 mortes no Barreiro 3',
      quando: 'Feito 27/11 às 09:15 · causa: picada de cobra · foto anexada',
    },
    impacto: 'Se aceitar os dois como estão, a transferência leva 86 cabeças, mas só existiam 83 depois das mortes.',
    opcoes: [
      { decisao: 'dois', destaque: 'Aceitar os dois e ajustar:', texto: 'mortes primeiro, transferência com 83 cab' },
      { decisao: 'A', destaque: null, texto: 'Aceitar só A · rejeitar B (avisa o Tião)' },
      { decisao: 'B', destaque: null, texto: 'Aceitar só B · rejeitar A (avisa o Zé Carlos)' },
    ],
    quemTambemResolve: 'Renata (consultora)',
  },
  {
    id: 'r2',
    titulo: 'Batida · Núcleo Recria 40',
    quando: '26/11',
    detalhe: 'fórmula v3 × v4',
    tituloDaPrevia: 'Batida · Núcleo Recria 40',
    antesValor: 'fórmula v3',
    antesLocal: 'na batida de 26/11',
    ladoA: {
      rotulo: 'A · celular do Sebastião',
      valor: 'Batida com a fórmula v3',
      quando: 'Feito 26/11 às 06:10 · sem sinal · enviado 26/11 19:30',
    },
    ladoB: {
      rotulo: 'B · tablet da sede',
      valor: 'Batida com a fórmula v4',
      quando: 'Feito 26/11 às 06:40 · enviado 26/11 06:41',
    },
    impacto: 'As duas batidas somam 6 sacos a mais que o estoque do Núcleo Recria 40.',
    opcoes: [
      { decisao: 'dois', destaque: 'Aceitar as duas e ajustar:', texto: 'a v4 vale a partir de 06:40' },
      { decisao: 'A', destaque: null, texto: 'Aceitar só A · rejeitar B (avisa a sede)' },
      { decisao: 'B', destaque: null, texto: 'Aceitar só B · rejeitar A (avisa o Sebastião)' },
    ],
    quemTambemResolve: 'Renata (consultora)',
  },
  {
    id: 'r3',
    titulo: 'Estoque · ureia (depósito Sede)',
    quando: '25/11',
    detalhe: '2 baixas',
    tituloDaPrevia: 'Estoque · ureia (depósito Sede)',
    antesValor: '1,6 t',
    antesLocal: 'no depósito Sede',
    ladoA: {
      rotulo: 'A · celular do Sebastião',
      valor: 'Baixa de 120 kg de ureia',
      quando: 'Feito 25/11 às 06:50 · sem sinal · enviado 25/11 17:20',
    },
    ladoB: {
      rotulo: 'B · celular do gerente',
      valor: 'Baixa de 150 kg de ureia',
      quando: 'Feito 25/11 às 07:05 · enviado 25/11 07:06',
    },
    impacto: 'As duas baixas somam 270 kg; a data limite da compra de ureia muda.',
    opcoes: [
      { decisao: 'dois', destaque: 'Aceitar as duas:', texto: 'baixa total de 270 kg' },
      { decisao: 'A', destaque: null, texto: 'Aceitar só A · rejeitar B (avisa o gerente)' },
      { decisao: 'B', destaque: null, texto: 'Aceitar só B · rejeitar A (avisa o Sebastião)' },
    ],
    quemTambemResolve: 'Renata (consultora)',
  },
];
