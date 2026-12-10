import { describe, expect, it } from 'vitest';
import { hectaresDeTeste } from '../testes/index.ts';
import { areaQueVale } from './areaQueVale.ts';

describe('D-204 · a área oficial, quando existe, vale no lugar da calculada', () => {
  it('oficial e calculada existem: vale a oficial e fica registrado que é a oficial', () => {
    expect(areaQueVale({ oficial: hectaresDeTeste(12.5), calculada: hectaresDeTeste(12.8) })).toEqual({
      ok: true,
      valor: { hectares: 12.5, origem: 'oficial' },
    });
  });

  it('só a calculada existe: vale a calculada e fica registrado que é a calculada', () => {
    expect(areaQueVale({ oficial: null, calculada: hectaresDeTeste(8.25) })).toEqual({
      ok: true,
      valor: { hectares: 8.25, origem: 'calculada' },
    });
  });

  it('sem área nenhuma não há área que valha: nada de zero inventado', () => {
    expect(areaQueVale({ oficial: null, calculada: null })).toEqual({
      ok: false,
      erro: { codigo: 'sem_area_do_pasto' },
    });
  });
});
