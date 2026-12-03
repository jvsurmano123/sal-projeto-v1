import type { DadosDoCadastroEmMassaDaTelaDeRebanho, DadosDosEncerradosDaTelaDeRebanho } from '@central/aplicacao';

export const ENCERRADOS_DE_EXEMPLO: DadosDosEncerradosDaTelaDeRebanho = {
  encerrados: [
    {
      id: 'L-03',
      nome: 'Bois terminação',
      pasto: 'Sede 04',
      encerradoEm: '18/10/2026',
      motivo: 'Abatido · com romaneio',
      zerados: 0,
      gmdCicloKg: 0.71,
    },
    {
      id: 'L-05',
      nome: 'Garrotes Sede',
      pasto: 'Sede 02',
      encerradoEm: '02/09/2026',
      motivo: 'Juntado ao L-07',
      zerados: 0,
      gmdCicloKg: 0.58,
    },
    {
      id: 'L-09',
      nome: 'Novilhas venda',
      pasto: 'Barreiro 01',
      encerradoEm: '15/06/2026',
      motivo: 'Vendido',
      zerados: 0,
      gmdCicloKg: null,
    },
    {
      id: 'L-02',
      nome: 'Lote teste',
      pasto: 'Mata 06',
      encerradoEm: '10/03/2026',
      motivo: 'Outro: duplicado',
      zerados: 38,
      gmdCicloKg: null,
    },
  ],
};

export const CADASTRO_EM_MASSA_DE_EXEMPLO: DadosDoCadastroEmMassaDaTelaDeRebanho = {
  pastos: [
    { nome: 'Barreiro 02', ocupadoPor: null },
    { nome: 'Sede 01', ocupadoPor: null },
    { nome: 'Sede 02', ocupadoPor: 'ocupado' },
    { nome: 'Sede 04', ocupadoPor: 'ocupado' },
    { nome: 'Sede 05', ocupadoPor: null },
  ],
  nomesEmUso: [
    { nome: 'Novilhas recria', lote: 'L-11' },
    { nome: 'Garrotes Mata', lote: 'L-07' },
  ],
  categorias: ['Bezerro', 'Boi magro', 'Garrote', 'Novilha', 'Touro', 'Vaca'],
  sexos: ['Macho', 'Fêmea'],
  racas: ['Nelore', 'Angus', 'Angus × Nelore'],
  suplementos: ['Mineral 80', 'Proteinado 0,1%', 'Creep Recria 0,3%'],
};
