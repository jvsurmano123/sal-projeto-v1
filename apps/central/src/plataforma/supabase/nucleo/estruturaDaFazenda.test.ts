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
    { id: 'p1', retiro_id: 'r1', nome: 'Pasto 12', area_oficial_ha: 120 },
    { id: 'p2', retiro_id: 'r1', nome: 'Aroeira', area_oficial_ha: null },
    { id: 'p3', retiro_id: 'r2', nome: 'Brejinho', area_oficial_ha: 80 },
  ],
  cochos: [{ pasto_id: 'p1' }, { pasto_id: 'p1' }, { pasto_id: 'p2' }],
  pluviometros: [{ retiro_id: 'r1' }],
  capatazes: [{ usuario_id: 'u1', retiros: ['r1'] }],
  nomes: new Map([['u1', 'Zé Luiz']]),
  forrageiras: [{ pasto_id: 'p1', nome: 'Mombaça' }],
  racasAtivas: 3,
};

describe('T-280 · D-820 · estrutura da fazenda lida do banco', () => {
  it('conta pastos, cochos e pluviômetros por retiro e mostra o capataz', () => {
    expect(estruturaDaFazenda(BASE).retiros).toEqual([
      { id: 'r1', nome: 'Sede', pastos: 2, capataz: 'Zé Luiz', currais: 0, cochos: 3, pluviometros: 1 },
      { id: 'r2', nome: 'Retiro Novo', pastos: 1, capataz: null, currais: 0, cochos: 0, pluviometros: 0 },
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
        capacidadeUa: null,
        capim: '—',
        cochos: 0,
      },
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
