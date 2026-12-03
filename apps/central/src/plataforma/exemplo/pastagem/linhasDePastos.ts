import type { PastoDaTelaDePastagem } from '@central/aplicacao';

export type LinhaDePasto = {
  readonly id: string;
  readonly nome: string;
  readonly retiro: string;
  readonly areaHa: number;
  readonly aee: number;
  readonly capim: string;
  readonly perfil: string;
  readonly lote: string | null;
  readonly cabecas: number;
  readonly capacidadeUa: number;
  readonly lotacao: number | null;
  readonly suporte: number;
  readonly estimado?: 'sim';
  readonly vedado?: number;
  readonly ocupado: number | null;
  readonly cochos: number;
  readonly condicao: PastoDaTelaDePastagem['condicao'];
  readonly infestacao: number;
  readonly invasoras: string;
  readonly aguada: string;
  readonly cerca: string;
  readonly condicaoDaCerca: PastoDaTelaDePastagem['condicaoDaCerca'];
  readonly celula: readonly [number, number];
};

export const LINHAS_DA_SEDE: readonly LinhaDePasto[] = [
  {
    id: 'piquete-01',
    nome: 'Piquete 01',
    retiro: 'Sede',
    areaHa: 214,
    aee: 91,
    capim: 'Marandu',
    perfil: 'Cespitoso',
    lote: 'Vacas V-02',
    cabecas: 190,
    capacidadeUa: 260,
    lotacao: 1.2,
    suporte: 1.6,
    ocupado: 41,
    cochos: 2,
    condicao: 'boa',
    infestacao: 1,
    invasoras: 'Mole',
    aguada: 'Bebedouro artificial',
    cerca: 'Arame liso',
    condicaoDaCerca: 'boa',
    celula: [0, 0],
  },
  {
    id: 'mangueira',
    nome: 'Mangueira',
    retiro: 'Barreiro',
    areaHa: 180,
    aee: 76,
    capim: 'Decumbens',
    perfil: 'Decumbente',
    lote: 'Bois B-02',
    cabecas: 296,
    capacidadeUa: 210,
    lotacao: 1.9,
    suporte: 1.48,
    ocupado: 19,
    cochos: 1,
    condicao: 'ruim',
    infestacao: 4,
    invasoras: 'Mista',
    aguada: 'Natural (rio/açude)',
    cerca: 'Farpado',
    condicaoDaCerca: 'ruim',
    celula: [0, 1],
  },
  {
    id: 'capao-alto',
    nome: 'Capão Alto',
    retiro: 'Sede',
    areaHa: 226,
    aee: 90,
    capim: 'Marandu',
    perfil: 'Cespitoso',
    lote: 'Vacas V-07',
    cabecas: 318,
    capacidadeUa: 330,
    lotacao: 1.5,
    suporte: 1.6,
    ocupado: 12,
    cochos: 2,
    condicao: 'boa',
    infestacao: 1,
    invasoras: 'Mole',
    aguada: 'Bebedouro artificial',
    cerca: 'Arame liso',
    condicaoDaCerca: 'boa',
    celula: [0, 2],
  },
  {
    id: 'aroeira',
    nome: 'Aroeira',
    retiro: 'Barreiro',
    areaHa: 120,
    aee: 86,
    capim: 'Mombaça',
    perfil: 'Cespitoso',
    lote: 'Novilhas N-05',
    cabecas: 70,
    capacidadeUa: 150,
    lotacao: 0.6,
    suporte: 1.5,
    ocupado: 8,
    cochos: 1,
    condicao: 'boa',
    infestacao: 0,
    invasoras: 'Mole',
    aguada: 'Poço',
    cerca: 'Elétrica',
    condicaoDaCerca: 'boa',
    celula: [0, 3],
  },
  {
    id: 'baixadao',
    nome: 'Baixadão',
    retiro: 'Sede',
    areaHa: 241,
    aee: 88,
    capim: 'Marandu',
    perfil: 'Cespitoso',
    lote: 'Garrotes G-14',
    cabecas: 412,
    capacidadeUa: 340,
    lotacao: 1.3,
    suporte: 1.6,
    ocupado: 23,
    cochos: 2,
    condicao: 'boa',
    infestacao: 2,
    invasoras: 'Mole',
    aguada: 'Bebedouro artificial',
    cerca: 'Arame liso',
    condicaoDaCerca: 'regular',
    celula: [1, 0],
  },
  {
    id: 'bebedouro-2',
    nome: 'Bebedouro 2',
    retiro: 'Sede',
    areaHa: 198,
    aee: 85,
    capim: 'Mombaça',
    perfil: 'Cespitoso',
    lote: 'Novilhas N-03',
    cabecas: 260,
    capacidadeUa: 300,
    lotacao: 1.4,
    suporte: 1.6,
    estimado: 'sim',
    ocupado: 15,
    cochos: 1,
    condicao: 'media',
    infestacao: 2,
    invasoras: 'Mista',
    aguada: 'Bebedouro artificial',
    cerca: 'Mista',
    condicaoDaCerca: 'regular',
    celula: [1, 1],
  },
];
