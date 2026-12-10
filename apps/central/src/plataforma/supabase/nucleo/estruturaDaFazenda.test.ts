import { describe, expect, it } from 'vitest';
import { estruturaDaFazenda, type LidoDaEstrutura } from './estruturaDaFazenda.ts';
import { forrageirasDosPastos } from './leitorDaEstrutura.ts';

const BASE: LidoDaEstrutura = {
  fazenda: 'Boa Vista',
  retiros: [
    { id: 'r1', nome: 'Sede' },
    { id: 'r2', nome: 'Retiro Novo' },
  ],
  pastos: [
    {
      id: 'p1',
      retiro_id: 'r1',
      nome: 'Pasto 12',
      area_oficial_ha: 120,
      area_calculada_ha: null,
      vale_a_calculada: false,
    },
    {
      id: 'p2',
      retiro_id: 'r1',
      nome: 'Aroeira',
      area_oficial_ha: null,
      area_calculada_ha: null,
      vale_a_calculada: false,
    },
    {
      id: 'p3',
      retiro_id: 'r2',
      nome: 'Brejinho',
      area_oficial_ha: 80,
      area_calculada_ha: null,
      vale_a_calculada: false,
    },
  ],
  currais: [
    { id: 'c1', retiro_id: 'r1', nome: 'Curral 1', sistema_de_terminacao_id: 's1' },
    { id: 'c2', retiro_id: 'r2', nome: 'Curral 2', sistema_de_terminacao_id: null },
  ],
  cochos: [
    { id: 'k1', nome: 'Cocho 1', pasto_id: 'p1', principal: true },
    { id: 'k2', nome: 'Cocho 2', pasto_id: 'p1', principal: false },
    { id: 'k3', nome: 'Cocho 3', pasto_id: 'p2', principal: false },
  ],
  pluviometros: [{ id: 'pl1', retiro_id: 'r1', nome: 'Pluviômetro da sede' }],
  sistemas: [{ id: 's1', nome: 'Confinamento' }],
  capatazes: [
    { usuario_id: 'u1', retiros: ['r1'] },
    { usuario_id: 'u2', retiros: ['r2'] },
  ],
  nomes: new Map([
    ['u1', 'Zé Luiz'],
    ['u2', 'Dito'],
  ]),
  forrageiras: [{ pasto_id: 'p1', nome: 'Mombaça' }],
  racasAtivas: 3,
};

describe('T-280 · D-820 · estrutura da fazenda lida do banco', () => {
  it('conta pastos, currais, cochos e pluviômetros por retiro e mostra os capatazes', () => {
    expect(estruturaDaFazenda(BASE).retiros).toEqual([
      {
        id: 'r1',
        nome: 'Sede',
        pastos: 2,
        capataz: 'Zé Luiz',
        capatazes: ['u1'],
        currais: 1,
        cochos: 3,
        pluviometros: 1,
      },
      {
        id: 'r2',
        nome: 'Retiro Novo',
        pastos: 1,
        capataz: 'Dito',
        capatazes: ['u2'],
        currais: 1,
        cochos: 0,
        pluviometros: 0,
      },
    ]);
  });

  it('D-204 · mostra a calculada quando ela vale, mesmo com oficial diferente', () => {
    const comCalculada: LidoDaEstrutura = {
      ...BASE,
      pastos: [
        {
          id: 'p1',
          retiro_id: 'r1',
          nome: 'Pasto 12',
          area_oficial_ha: 120,
          area_calculada_ha: 118.5,
          vale_a_calculada: true,
        },
      ],
    };
    expect(estruturaDaFazenda(comCalculada).pastos).toEqual([
      {
        id: 'p1',
        retiroId: 'r1',
        nome: 'Pasto 12',
        areaHa: 118.5,
        areaEstimada: 'nao',
        areaCalculada: 118.5,
        valeACalculada: true,
        capacidadeUa: null,
        capim: 'Mombaça',
        cochos: 2,
      },
    ]);
  });

  it('marca área sem cadastro oficial como estimada e usa a forrageira do parâmetro', () => {
    expect(estruturaDaFazenda(BASE).pastos).toEqual([
      {
        id: 'p1',
        retiroId: 'r1',
        nome: 'Pasto 12',
        areaHa: 120,
        areaEstimada: 'nao',
        areaCalculada: null,
        valeACalculada: false,
        capacidadeUa: null,
        capim: 'Mombaça',
        cochos: 2,
      },
      {
        id: 'p2',
        retiroId: 'r1',
        nome: 'Aroeira',
        areaHa: 0,
        areaEstimada: 'sim',
        areaCalculada: null,
        valeACalculada: false,
        capacidadeUa: null,
        capim: '—',
        cochos: 1,
      },
      {
        id: 'p3',
        retiroId: 'r2',
        nome: 'Brejinho',
        areaHa: 80,
        areaEstimada: 'nao',
        areaCalculada: null,
        valeACalculada: false,
        capacidadeUa: null,
        capim: '—',
        cochos: 0,
      },
    ]);
  });

  it('lista currais, cochos, pluviômetros, sistemas e capatazes para os formulários', () => {
    const estrutura = estruturaDaFazenda(BASE);
    expect(estrutura.currais).toEqual([
      { id: 'c1', retiroId: 'r1', nome: 'Curral 1', sistemaDeTerminacaoId: 's1' },
      { id: 'c2', retiroId: 'r2', nome: 'Curral 2', sistemaDeTerminacaoId: null },
    ]);
    expect(estrutura.cochos).toHaveLength(3);
    expect(estrutura.cochos[0]).toEqual({ id: 'k1', nome: 'Cocho 1', pastoId: 'p1', principal: true });
    expect(estrutura.pluviometros).toEqual([{ id: 'pl1', retiroId: 'r1', nome: 'Pluviômetro da sede' }]);
    expect(estrutura.sistemasDeTerminacao).toEqual([{ id: 's1', nome: 'Confinamento' }]);
    expect(estrutura.capatazes).toEqual([
      { usuarioId: 'u1', nome: 'Zé Luiz', retiros: ['r1'] },
      { usuarioId: 'u2', nome: 'Dito', retiros: ['r2'] },
    ]);
  });

  it('sem pasto, os retiros ficam zerados e as raças continuam contadas', () => {
    const resultado = estruturaDaFazenda({
      ...BASE,
      pastos: [],
      cochos: [],
      pluviometros: [],
      forrageiras: [],
    });
    expect(resultado.pastos).toEqual([]);
    expect(resultado.retiros[0]?.pastos).toBe(0);
    expect(resultado.racas).toBe(3);
  });
});

describe('T-280 · leitura do parâmetro de forrageira do pasto', () => {
  it('junta o nome da forrageira e ignora parâmetro sem forrageira conhecida ou sem lista', () => {
    const nomes = new Map([['f1', 'Mombaça']]);
    expect(
      forrageirasDosPastos(
        [
          { pasto_id: 'p1', forrageira_id: 'f1' },
          { pasto_id: 'p2', forrageira_id: 'f2' },
        ],
        nomes,
      ),
    ).toEqual([{ pasto_id: 'p1', nome: 'Mombaça' }]);
    expect(forrageirasDosPastos(null, nomes)).toEqual([]);
  });
});
