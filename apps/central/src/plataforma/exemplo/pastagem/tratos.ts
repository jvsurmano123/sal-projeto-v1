import type { DadosDosTratosDaTelaDePastagem, ExecucaoDeTratoDaTelaDePastagem } from '@central/aplicacao';

function feita(execucao: ExecucaoDeTratoDaTelaDePastagem): ExecucaoDeTratoDaTelaDePastagem {
  return execucao;
}

function pendente(pasto: string, areaDoPastoHa: number): ExecucaoDeTratoDaTelaDePastagem {
  return { pasto, data: null, areaFeitaHa: 0, areaDoPastoHa, quantidade: null, lancadoPor: null };
}

export const TRATOS_DE_EXEMPLO: DadosDosTratosDaTelaDePastagem = {
  safra: 'Safra 2026/27',
  plano: {
    titulo: 'Plano de tratos 2026/27',
    versao: 3,
    vigencia: 'vigente desde 14/10 · entregue 15/10 · visto pelo cliente 16/10',
  },
  operacoes: [
    {
      id: 'adubacao-out',
      nome: 'Adubação de manutenção out/26',
      produto: '20-00-20 · 200 kg/ha',
      mes: 'out',
      pastos: 4,
      areaPlanejadaHa: 848,
      quantidadePlanejada: 170,
      unidade: 't',
      atrasada: 'nao',
      execucoes: [
        feita({
          pasto: 'Capão Alto',
          data: '06/10 · seg',
          areaFeitaHa: 226,
          areaDoPastoHa: 226,
          quantidade: 45.2,
          lancadoPor: 'Zé Carlos (capataz)',
        }),
        feita({
          pasto: 'Piquete 01',
          data: '07/10 · ter',
          areaFeitaHa: 214,
          areaDoPastoHa: 214,
          quantidade: 42.8,
          lancadoPor: 'Zé Carlos (capataz)',
        }),
        feita({
          pasto: 'Pasto do Meio',
          data: '08/10 · qua',
          areaFeitaHa: 205,
          areaDoPastoHa: 205,
          quantidade: 41,
          lancadoPor: 'Zé Carlos (capataz)',
        }),
        feita({
          pasto: 'Baixadão',
          data: '09/10 · qui',
          areaFeitaHa: 203,
          areaDoPastoHa: 203,
          quantidade: 40.6,
          lancadoPor: 'Zé Carlos (capataz)',
        }),
      ],
    },
    {
      id: 'calagem-nov',
      nome: 'Calagem nov/26',
      produto: 'Calcário dolomítico · 2 t/ha',
      mes: 'nov',
      pastos: 3,
      areaPlanejadaHa: 700,
      quantidadePlanejada: 1400,
      unidade: 't',
      atrasada: 'nao',
      execucoes: [
        feita({
          pasto: 'Mata 2',
          data: '08/11 · sáb',
          areaFeitaHa: 172,
          areaDoPastoHa: 172,
          quantidade: 344,
          lancadoPor: 'Zé Carlos (capataz)',
        }),
        feita({
          pasto: 'Mangueira',
          data: '19/11 · qua',
          areaFeitaHa: 264,
          areaDoPastoHa: 180,
          quantidade: 526,
          lancadoPor: 'Zé Carlos',
        }),
        pendente('Veredão', 348),
      ],
    },
    {
      id: 'rocada-nov',
      nome: 'Roçada de invasoras nov/26',
      produto: 'Roçadeira · mecânica',
      mes: 'nov',
      pastos: 2,
      areaPlanejadaHa: 300,
      quantidadePlanejada: 0,
      unidade: 'ha',
      atrasada: 'sim',
      execucoes: [pendente('Mangueira', 180), pendente('Cumbuca', 120)],
    },
    {
      id: 'herbicida-jan',
      nome: 'Herbicida seletivo jan/27',
      produto: '2,4-D + picloram · 2 L/ha',
      mes: 'jan',
      pastos: 3,
      areaPlanejadaHa: 462,
      quantidadePlanejada: 924,
      unidade: 'L',
      atrasada: 'nao',
      execucoes: [pendente('Mata 2', 172), pendente('Reserva', 164), pendente('Mata 1', 126)],
    },
  ],
};
