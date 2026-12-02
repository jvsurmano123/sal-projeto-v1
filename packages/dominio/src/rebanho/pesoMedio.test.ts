import { describe, expect, it } from 'vitest';
import { criarPesoMedio, origemDaConta } from './pesoMedio.ts';

describe('D-043 · D-140 · PesoMedio guarda os quilos e a origem', () => {
  it('aceita peso de pesagem', () => {
    expect(criarPesoMedio(325.726, 'pesagem')).toEqual({ ok: true, valor: { quilos: 325.726, origem: 'pesagem' } });
  });

  it('aceita peso estimado', () => {
    expect(criarPesoMedio(240, 'estimado')).toEqual({ ok: true, valor: { quilos: 240, origem: 'estimado' } });
  });

  it.each([
    ['zero, que seria peso inventado', 0],
    ['negativo', -1],
    ['NaN', Number.NaN],
    ['infinito', Number.POSITIVE_INFINITY],
  ])('recusa peso %s', (_caso, quilos) => {
    expect(criarPesoMedio(quilos, 'pesagem')).toEqual({
      ok: false,
      erro: { codigo: 'peso_medio_invalido', informado: quilos },
    });
  });

  it.each([
    ['origem desconhecida', 'chute'],
    ['maiúscula', 'Pesagem'],
    ['texto vazio', ''],
  ])('recusa %s', (_caso, origem) => {
    expect(criarPesoMedio(300, origem)).toEqual({
      ok: false,
      erro: { codigo: 'origem_do_peso_invalida', informado: origem },
    });
  });
});

describe('D-043 · qualquer conta com um peso estimado devolve resultado estimado', () => {
  it('só pesagens dão resultado de pesagem', () => {
    expect(origemDaConta('pesagem', 'pesagem', 'pesagem')).toBe('pesagem');
  });

  it('um peso estimado entre pesagens torna a conta estimada', () => {
    expect(origemDaConta('pesagem', 'estimado', 'pesagem')).toBe('estimado');
  });

  it('o peso estimado pode vir primeiro', () => {
    expect(origemDaConta('estimado', 'pesagem')).toBe('estimado');
  });

  it('um peso só mantém a origem dele', () => {
    expect(origemDaConta('pesagem')).toBe('pesagem');
    expect(origemDaConta('estimado')).toBe('estimado');
  });
});
