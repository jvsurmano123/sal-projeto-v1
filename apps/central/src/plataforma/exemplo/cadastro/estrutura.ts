import type {
  CapatazDaTelaDeCadastro,
  CochoDaTelaDeCadastro,
  CurralDaTelaDeCadastro,
  DadosDaEstruturaDaTelaDeCadastro,
  PluviometroDaTelaDeCadastro,
} from '@central/aplicacao';

function cochosDoPasto(pastoId: string, quantidade: number, inicio: number): readonly CochoDaTelaDeCadastro[] {
  return Array.from({ length: quantidade }, (_, indice) => ({
    id: `${pastoId}-cocho-${String(inicio + indice)}`,
    nome: `Cocho ${String(inicio + indice)}`,
    pastoId,
    principal: indice === 0,
  }));
}

const COCHOS_DA_SEDE: readonly CochoDaTelaDeCadastro[] = [
  ...cochosDoPasto('p12', 2, 1),
  ...cochosDoPasto('p13', 2, 3),
  ...cochosDoPasto('aroeira', 1, 5),
  ...cochosDoPasto('brejao', 1, 6),
  ...cochosDoPasto('capao', 1, 7),
];

const CURRAIS_DA_SEDE: readonly CurralDaTelaDeCadastro[] = [1, 2, 3].map((numero) => ({
  id: `sede-curral-${String(numero)}`,
  retiroId: 'sede',
  nome: `Curral ${String(numero)}`,
  sistemaDeTerminacaoId: null,
}));

const CURRAIS_DO_CONFINAMENTO: readonly CurralDaTelaDeCadastro[] = Array.from({ length: 12 }, (_, indice) => ({
  id: `confinamento-curral-${String(indice + 1)}`,
  retiroId: 'confinamento',
  nome: `Curral ${String(indice + 1)}`,
  sistemaDeTerminacaoId: 'sistema-confinamento',
}));

const PLUVIOMETROS: readonly PluviometroDaTelaDeCadastro[] = [
  { id: 'pluviometro-sede', retiroId: 'sede', nome: 'Pluviômetro da sede' },
];

const CAPATAZES: readonly CapatazDaTelaDeCadastro[] = [
  { usuarioId: 'capataz-ze-luiz', nome: 'Zé Luiz', retiros: ['sede'] },
  { usuarioId: 'capataz-dito', nome: 'Dito', retiros: ['novo'] },
];

export const ESTRUTURA_DE_EXEMPLO: DadosDaEstruturaDaTelaDeCadastro = {
  fazenda: 'Fazenda Boa Vista',
  sistemasDeTerminacao: [
    { id: 'sistema-confinamento', nome: 'Confinamento' },
    { id: 'sistema-semiconfinamento', nome: 'Semiconfinamento' },
    { id: 'sistema-sequestro', nome: 'Sequestro' },
    { id: 'sistema-pasto', nome: 'Terminação a pasto' },
  ],
  racas: 3,
  retiros: [
    {
      id: 'sede',
      nome: 'Sede',
      pastos: 18,
      capataz: 'Zé Luiz',
      capatazes: ['capataz-ze-luiz'],
      currais: 3,
      cochos: 26,
      pluviometros: 1,
    },
    {
      id: 'novo',
      nome: 'Retiro Novo',
      pastos: 14,
      capataz: 'Dito',
      capatazes: ['capataz-dito'],
      currais: 0,
      cochos: 0,
      pluviometros: 0,
    },
    {
      id: 'aroeira',
      nome: 'Retiro Aroeira',
      pastos: 9,
      capataz: null,
      capatazes: [],
      currais: 0,
      cochos: 0,
      pluviometros: 0,
    },
    {
      id: 'confinamento',
      nome: 'Confinamento',
      pastos: 0,
      capataz: null,
      capatazes: [],
      currais: 12,
      cochos: 0,
      pluviometros: 0,
    },
  ],
  currais: [...CURRAIS_DA_SEDE, ...CURRAIS_DO_CONFINAMENTO],
  cochos: COCHOS_DA_SEDE,
  pluviometros: PLUVIOMETROS,
  capatazes: CAPATAZES,
  pastos: [
    {
      id: 'p12',
      retiroId: 'sede',
      nome: 'Pasto 12',
      areaHa: 48.2,
      areaEstimada: 'nao',
      capacidadeUa: 72,
      capim: 'Mombaça',
      cochos: 2,
    },
    {
      id: 'p13',
      retiroId: 'sede',
      nome: 'Pasto 13',
      areaHa: 51.7,
      areaEstimada: 'nao',
      capacidadeUa: 78,
      capim: 'Mombaça',
      cochos: 2,
    },
    {
      id: 'aroeira',
      retiroId: 'sede',
      nome: 'Aroeira',
      areaHa: 62,
      areaEstimada: 'sim',
      capacidadeUa: null,
      capim: 'Braquiarão',
      cochos: 1,
    },
    {
      id: 'brejao',
      retiroId: 'sede',
      nome: 'Brejão',
      areaHa: 39.5,
      areaEstimada: 'nao',
      capacidadeUa: 55,
      capim: 'Humidícola',
      cochos: 1,
    },
    {
      id: 'capao',
      retiroId: 'sede',
      nome: 'Capão Seco',
      areaHa: 44.1,
      areaEstimada: 'nao',
      capacidadeUa: 60,
      capim: 'Braquiarão',
      cochos: 1,
    },
    {
      id: 'piquete1',
      retiroId: 'sede',
      nome: 'Piquete 1',
      areaHa: 6.8,
      areaEstimada: 'nao',
      capacidadeUa: 12,
      capim: 'Tifton 85',
      cochos: 0,
    },
  ],
};
