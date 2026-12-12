import type { DadosDasRevisoesDaTelaDeRotina, DadosDasSugestoesDaTelaDeRotina } from '@central/aplicacao';

export const REVISOES_DE_EXEMPLO: DadosDasRevisoesDaTelaDeRotina = {
  resolvidasEm30Dias: 9,
  itens: [
    {
      id: 'R-1',
      tipo: 'conflito',
      rotulo: 'Conflito · Distribuição',
      titulo: 'Pasto 12 · Lote 07 · 28/11',
      apoio: 'Zé Luiz (celular) × Marcos (PC) · há 2 dias',
      aviso: null,
      acoesDoAviso: [],
      ajuste: { sacos: 9, payload: { sacos: 9 } },

      comparacao: {
        sobretitulo: 'Distribuição · Dia da fazenda 28/11/2026',
        titulo: 'Pasto 12 · Lote 07 (Garrotes 12–18 m · 214 cab)',
        aparelho: {
          titulo: 'No aparelho do Zé Luiz (capataz)',
          sacos: 9,
          kg: 270,
          linhas: [
            'Lançado 28/11 às 06:52 · sem sinal',
            'Cocho: ruim · reservatório: sim',
            'Enviado 29/11 às 18:10 (Wi-Fi da sede)',
          ],
        },
        sistema: {
          titulo: 'Já no sistema · Marcos (gerente, PC)',
          sacos: 6,
          kg: 180,
          linhas: [
            'Lançado 28/11 às 14:30 · pela anotação do caderno',
            'Cocho: — · reservatório: —',
            'Meta do PAN para o dia: 7,1 sacos',
          ],
        },
        explicacao: 'Os dois lançamentos são do mesmo cocho e do mesmo dia: provavelmente é a mesma distribuição.',
        quemDecide:
          'Quem decide: consultor marcado ou gerente da fazenda (D-207). O capataz recebe o aviso “sua distribuição de 28/11 foi revisada”.',
      },
    },
    {
      id: 'R-2',
      tipo: 'nao-registrada',
      rotulo: 'Não registrada · Batida',
      titulo: 'Proteinado 0,1% · 120 sc · 24/11',
      apoio: 'Faltou estoque de ureia (precisava 150 kg)',
      comparacao: null,
      aviso:
        'Batida 24/11 não registrada: o servidor não aceitou e o estoque não foi alterado. Faltou estoque: lance a entrada do insumo e depois toque em “Tentar de novo”.',
      acoesDoAviso: ['Entrada de estoque', 'Corrigir lançamento', 'Tentar de novo'],
    },
    {
      id: 'R-3',
      tipo: 'conflito',
      rotulo: 'Conflito · Morte',
      titulo: 'Lote 03 · Garrotes · 22/11',
      apoio: 'Mesma morte lançada por 2 pessoas?',
      comparacao: null,
      aviso: null,
      acoesDoAviso: [],
    },
  ],
};

export const SUGESTOES_DE_EXEMPLO: DadosDasSugestoesDaTelaDeRotina = {
  sugestoes: [
    {
      id: 'S-1',
      origem: 'regra',
      rotuloDaOrigem: 'Regra · peso fora da faixa da categoria',
      titulo: 'Pesagem do Lote 05 · Novilhas 18–24 m · 26/11',
      descricao:
        'Lançou 3.120 kg de peso médio. A faixa da categoria é 280–380 kg e a pesagem anterior foi 312 kg. Parece uma vírgula esquecida.',
      destaque: '3.120 kg',
      sugestaoRotulo: 'Marca da regra',
      sugestaoTexto: '≈ 312,0 kg',
      acaoPrincipal: 'Sugerir correção',
      acoesSecundarias: ['Descartar'],
      situacao: 'aberta',
      pedeValor: 'sim',
      motivoDaFazenda: null,
    },
    {
      id: 'S-2',
      origem: 'ia',
      rotuloDaOrigem: 'IA · distribuição repetida',
      titulo: 'Distribuição no Pasto Aroeira · 25/11 · lançada 2× com 2 min de diferença',
      descricao: 'Mesmo capataz, mesmo cocho, 8 sacos cada. O consumo do lote no dia ficaria em 410 g/cab (PAN 200).',
      destaque: '',
      sugestaoRotulo: 'Marca da regra',
      sugestaoTexto: 'Apagar o 2º lançamento',
      acaoPrincipal: 'Ver os dois',
      acoesSecundarias: ['Sugerir anular o repetido', 'Descartar'],
      situacao: 'aberta',
      pedeValor: 'nao',
      motivoDaFazenda: null,
    },
  ],
};
