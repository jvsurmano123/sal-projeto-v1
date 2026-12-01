import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno';
import {
  cabecasDeTeste,
  diaDeTeste,
  fusoDeTeste,
  idDeEventoDeTeste,
  instanteDeTeste,
  kgPvPorHaDeTeste,
  pesoMedioDeTeste,
} from '.';

describe('ENG-101 · fábricas de teste do domínio compartilhado', () => {
  it('diaDeTeste cria o dia da fazenda pelo texto AAAA-MM-DD', () => {
    expect(diaDeTeste('2026-11-28')).toBe('2026-11-28');
  });

  it('instanteDeTeste lê o instante ISO com fuso explícito', () => {
    expect(instanteDeTeste('2026-11-29T03:30:00Z')).toBe(Date.UTC(2026, 10, 29, 3, 30));
    expect(instanteDeTeste('2026-11-28T23:30:00-04:00')).toBe(Date.UTC(2026, 10, 29, 3, 30));
  });

  it('fusoDeTeste cria o fuso IANA', () => {
    expect(fusoDeTeste('America/Cuiaba')).toBe('America/Cuiaba');
  });

  it('idDeEventoDeTeste gera uuid v7 fixo e ordenado pelo número', () => {
    expect(idDeEventoDeTeste(1)).toBe('00000000-0000-7000-8000-000000000001');
    expect(idDeEventoDeTeste(2) > idDeEventoDeTeste(1)).toBe(true);
  });

  it('cabecasDeTeste, kgPvPorHaDeTeste e pesoMedioDeTeste criam os objetos de valor do núcleo', () => {
    expect(cabecasDeTeste(111)).toBe(111);
    expect(kgPvPorHaDeTeste(448.92)).toBe(448.92);
    expect(pesoMedioDeTeste(240, 'estimado')).toEqual({ quilos: 240, origem: 'estimado' });
  });

  it.each([
    ['cabeças fracionadas', () => cabecasDeTeste(1.5)],
    ['kg PV/ha negativo', () => kgPvPorHaDeTeste(-1)],
    ['peso médio zero', () => pesoMedioDeTeste(0, 'pesagem')],
    ['dia inválido', () => diaDeTeste('2026-02-30')],
    ['instante sem fuso', () => instanteDeTeste('2026-11-29T03:30:00')],
    ['instante ilegível', () => instanteDeTeste('ontem')],
    ['instante com hora 24', () => instanteDeTeste('2026-11-29T24:00Z')],
    ['fuso inválido', () => fusoDeTeste('America/Atlantida')],
    ['número de id negativo', () => idDeEventoDeTeste(-1)],
  ])('falha alto com %s, para o teste não seguir com dado errado', (_caso, criar) => {
    expect(criar).toThrow(ErroInterno);
  });
});
