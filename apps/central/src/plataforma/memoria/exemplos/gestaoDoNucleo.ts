import type {
  EpocaDoMes,
  LinhaDeNucleo,
  NucleoDaRegiaoDeExemplo,
} from '../../../funcionalidades/gestao-regional/portas.ts';

const NUCLEOS: ReadonlyArray<LinhaDeNucleo> = [
  {
    id: 'mineral-80',
    nome: 'Mineral Máxima 80',
    detalhe: 'águas · 12 clientes',
    toneladas: [38, 36, 37, 40, 34, 20, 14, 12, 12, 14, 28, 40],
  },
  {
    id: 'proteinado-40',
    nome: 'Proteinado Seca 40',
    detalhe: 'seca · 21 clientes',
    toneladas: [4, 3, 3, 8, 30, 62, 80, 86, 88, 84, 60, 12],
  },
  {
    id: 'proteico-energetico',
    nome: 'Proteico-energético Terminação',
    detalhe: '8 clientes',
    toneladas: [14, 14, 14, 16, 18, 22, 26, 28, 29, 27, 18, 16],
  },
  {
    id: 'creep-cria',
    nome: 'Núcleo Creep Cria',
    detalhe: '5 clientes',
    toneladas: [6, 5, 6, 7, 6, 14, 16, 16, 16, 14, 6, 6],
  },
];

type Cabecalho = Pick<LinhaDeNucleo, 'id' | 'nome' | 'detalhe'>;

function totalDoMes(mes: number): number {
  return NUCLEOS.reduce((soma, { toneladas }) => soma + (toneladas[mes] ?? 0), 0);
}

function partes(cabecalho: Cabecalho, fracao: number): LinhaDeNucleo {
  return {
    ...cabecalho,
    toneladas: Array.from({ length: 12 }, (_, mes) => Math.round(totalDoMes(mes) * fracao)),
  };
}

function resto(cabecalho: Cabecalho, ocupadas: ReadonlyArray<LinhaDeNucleo>): LinhaDeNucleo {
  return {
    ...cabecalho,
    toneladas: Array.from(
      { length: 12 },
      (_, mes) => totalDoMes(mes) - ocupadas.reduce((soma, { toneladas }) => soma + (toneladas[mes] ?? 0), 0),
    ),
  };
}

const POR_CONSULTOR = [
  partes({ id: 'renata', nome: 'Renata Alves', detalhe: '18 clientes' }, 0.4),
  partes({ id: 'diego', nome: 'Diego Furtado', detalhe: '12 clientes' }, 0.3),
];

const POR_CLIENTE = [
  partes({ id: 'tres-lagoas', nome: 'Grupo Três Lagoas', detalhe: '3 fazendas' }, 0.45),
  partes({ id: 'boa-vista', nome: 'Agropecuária Boa Vista', detalhe: '2 fazendas' }, 0.25),
];

const EPOCAS: ReadonlyArray<EpocaDoMes> = [
  'aguas',
  'aguas',
  'aguas',
  'aguas',
  'aguas',
  'seca',
  'seca',
  'seca',
  'seca',
  'seca',
  'seca',
  'aguas',
];

export const nucleoDaRegiaoDeExemplo: NucleoDaRegiaoDeExemplo = {
  origem: 'exemplo',
  regiao: 'Centro-Oeste',
  janela: 'dez 2026 – nov 2027',
  meses: ['dez', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov'],
  epocas: EPOCAS,
  clientesSemPlano: 3,
  agrupamentos: {
    nucleo: NUCLEOS,
    consultor: [...POR_CONSULTOR, resto({ id: 'paula', nome: 'Paula Menezes', detalhe: '11 clientes' }, POR_CONSULTOR)],
    cliente: [...POR_CLIENTE, resto({ id: 'ouro-fino', nome: 'Fazenda Ouro Fino', detalhe: '1 fazenda' }, POR_CLIENTE)],
    regiao: [resto({ id: 'centro-oeste', nome: 'Centro-Oeste', detalhe: '64 clientes' }, [])],
  },
};
