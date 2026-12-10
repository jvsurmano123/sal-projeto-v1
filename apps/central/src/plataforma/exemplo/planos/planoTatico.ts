import type { DadosDoPlanoTaticoDaTelaDePlanos, MesDoCronogramaDaTelaDePlanos } from '@central/aplicacao';

type Trinca = readonly [number, number, number];

function contagem([confinamento, semiconfinamento, tip]: Trinca) {
  return { confinamento, semiconfinamento, tip };
}

type EntradaDoMes = {
  readonly nome: string;
  readonly entram: Trinca;
  readonly emTerminacao: number;
  readonly saem: Trinca;
  readonly realizado?: Trinca;
  readonly emAndamento?: 'sim';
};

function mes(entrada: EntradaDoMes): MesDoCronogramaDaTelaDePlanos {
  return {
    mes: entrada.nome,
    entram: contagem(entrada.entram),
    emTerminacao: entrada.emTerminacao,
    saem: contagem(entrada.saem),
    realizado: entrada.realizado === undefined ? null : contagem(entrada.realizado),
    emAndamento: entrada.emAndamento ?? 'nao',
  };
}

const ZERO: Trinca = [0, 0, 0];

export const PLANO_TATICO_DE_EXEMPLO: DadosDoPlanoTaticoDaTelaDePlanos = {
  titulo: 'Plano Tático 2026/27',
  ano: 2027,
  revisao: 3,
  versaoPublicada: 2,
  alteracoes: 3,
  detalheDaBase: 'v2 vigente desde 12/09/2026 · entregue 14/09 · visto 3× pelo dono',
  editando: 'Renata Alves',
  periodo: 'jun 2026 – mai 2027',
  capacidadeDoConfinamento: 1000,
  sistemaDoConfinamento: 'confinamento',
  versoes: [
    { versao: 2, nota: 'Vigente desde 12/09/2026 · entregue 14/09' },
    { versao: 1, nota: 'Publicada em 02/06/2026 · substituída pela v2' },
  ],
  categorias: [
    { id: 'garrote', codigo: 'garrote', nome: 'Garrote' },
    { id: 'novilha', codigo: 'novilha', nome: 'Novilha' },
    { id: 'boi_terminacao', codigo: 'boi_terminacao', nome: 'Boi de terminação' },
  ],
  sistemas: [
    { id: 'confinamento', nome: 'Confinamento', diasPadrao: 100, capacidade: 1000, ativo: 'sim' },
    { id: 'semiconfinamento', nome: 'Semiconfinamento', diasPadrao: 120, capacidade: 600, ativo: 'sim' },
    { id: 'tip', nome: 'TIP · terminação a pasto', diasPadrao: 150, capacidade: null, ativo: 'sim' },
    { id: 'sequestro', nome: 'Sequestro', diasPadrao: null, capacidade: 300, ativo: 'nao' },
  ],
  entradas: [
    {
      id: 'e1',
      categoriaId: 'garrote',
      data: '05/11/26',
      sistemaId: 'confinamento',
      cabecas: 300,
      dias: 90,
      saida: '03/02/27',
      situacao: 'realizada',
      cabecasReais: 296,
    },
    {
      id: 'e2',
      categoriaId: 'garrote',
      data: '08/12/26',
      sistemaId: 'confinamento',
      cabecas: 260,
      dias: 100,
      saida: '18/03/27',
      situacao: 'planejada',
      cabecasReais: null,
    },
    {
      id: 'e3',
      categoriaId: 'boi_terminacao',
      data: '15/01/27',
      sistemaId: 'tip',
      cabecas: 200,
      dias: 150,
      saida: '14/06/27',
      situacao: 'planejada',
      cabecasReais: null,
    },
    {
      id: 'e4',
      categoriaId: 'novilha',
      data: '02/02/27',
      sistemaId: 'semiconfinamento',
      cabecas: 180,
      dias: 120,
      saida: '02/06/27',
      situacao: 'planejada',
      cabecasReais: null,
    },
    {
      id: 'e5',
      categoriaId: 'garrote',
      data: '20/03/27',
      sistemaId: 'confinamento',
      cabecas: 240,
      dias: 100,
      saida: '28/06/27',
      situacao: 'cancelada',
      cabecasReais: null,
    },
    {
      id: 'e6',
      categoriaId: 'garrote',
      data: '10/10/26',
      sistemaId: 'confinamento',
      cabecas: 220,
      dias: 100,
      saida: '18/01/27',
      situacao: 'realizada',
      cabecasReais: 220,
    },
    {
      id: 'e7',
      categoriaId: 'novilha',
      data: '12/09/26',
      sistemaId: 'semiconfinamento',
      cabecas: 180,
      dias: 120,
      saida: '10/01/27',
      situacao: 'realizada',
      cabecasReais: 176,
    },
  ],
  meses: [
    mes({ nome: 'jun/26', entram: [300, 0, 0], emTerminacao: 860, saem: [100, 0, 0], realizado: [98, 0, 0] }),
    mes({ nome: 'jul/26', entram: ZERO, emTerminacao: 740, saem: [100, 0, 0], realizado: [100, 0, 0] }),
    mes({ nome: 'ago/26', entram: [240, 0, 0], emTerminacao: 860, saem: ZERO }),
    mes({ nome: 'set/26', entram: [0, 180, 0], emTerminacao: 780, saem: [140, 60, 0], realizado: [118, 60, 0] }),
    mes({ nome: 'out/26', entram: [220, 0, 0], emTerminacao: 820, saem: [180, 0, 0], realizado: [174, 0, 0] }),
    mes({
      nome: 'nov/26',
      entram: [300, 0, 0],
      emTerminacao: 1000,
      saem: [100, 0, 0],
      realizado: [94, 0, 0],
      emAndamento: 'sim',
    }),
    mes({ nome: 'dez/26', entram: [260, 0, 0], emTerminacao: 1060, saem: [200, 0, 0] }),
    mes({ nome: 'jan/27', entram: [0, 0, 200], emTerminacao: 1200, saem: [60, 0, 120] }),
    mes({ nome: 'fev/27', entram: ZERO, emTerminacao: 940, saem: [160, 100, 0] }),
    mes({ nome: 'mar/27', entram: ZERO, emTerminacao: 700, saem: [240, 0, 0] }),
    mes({ nome: 'abr/27', entram: [0, 180, 0], emTerminacao: 520, saem: [360, 0, 0] }),
    mes({ nome: 'mai/27', entram: [240, 0, 0], emTerminacao: 520, saem: [240, 0, 0] }),
  ],
};
