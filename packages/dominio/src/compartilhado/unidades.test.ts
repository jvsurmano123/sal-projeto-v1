import { describe, expect, it } from 'vitest';
import { criarCabecas } from './cabecas.ts';
import { criarDias } from './dias.ts';
import { criarFracao } from './fracao.ts';
import { criarHectares } from './hectares.ts';

const VALORES_QUE_NAO_SAO_NUMERO: [string, number][] = [
  ['NaN', Number.NaN],
  ['infinito', Number.POSITIVE_INFINITY],
  ['infinito negativo', Number.NEGATIVE_INFINITY],
];

describe('D-911 · ENG-021 · spec 0005 (7.1) · Fracao vai de 0 a 1', () => {
  it.each([0, 0.05, 0.9, 1])('aceita %s', (informado) => {
    expect(criarFracao(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each<[string, number]>([
    ['negativa', -0.01],
    ['acima de 1', 1.01],
    ['porcentagem digitada como 90', 90],
    ...VALORES_QUE_NAO_SAO_NUMERO,
  ])('recusa %s', (_caso, informado) => {
    expect(criarFracao(informado)).toEqual({ ok: false, erro: { codigo: 'fracao_invalida', informado } });
  });
});

describe('D-911 · ENG-021 · spec 0005 (7.1) · Hectares é maior que zero', () => {
  it.each([0.01, 5.994, 323.695])('aceita %s ha', (informado) => {
    expect(criarHectares(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each<[string, number]>([['zero', 0], ['negativo', -6.66], ...VALORES_QUE_NAO_SAO_NUMERO])(
    'recusa %s',
    (_caso, informado) => {
      expect(criarHectares(informado)).toEqual({ ok: false, erro: { codigo: 'hectares_invalidos', informado } });
    },
  );
});

describe('D-911 · ENG-021 · spec 0005 (7.1) · Cabecas é inteiro maior ou igual a zero', () => {
  it.each([0, 1, 447])('aceita %s cabeças', (informado) => {
    expect(criarCabecas(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each<[string, number]>([
    ['negativo', -1],
    ['fracionado', 12.5],
    ['acima do inteiro seguro', Number.MAX_SAFE_INTEGER + 1],
    ...VALORES_QUE_NAO_SAO_NUMERO,
  ])('recusa %s', (_caso, informado) => {
    expect(criarCabecas(informado)).toEqual({ ok: false, erro: { codigo: 'cabecas_invalidas', informado } });
  });
});

describe('D-911 · ENG-021 · spec 0005 (7.1) · Dias é inteiro maior ou igual a zero', () => {
  it.each([0, 150, 215, 365])('aceita %s dias', (informado) => {
    expect(criarDias(informado)).toEqual({ ok: true, valor: informado });
  });

  it.each<[string, number]>([
    ['negativo', -1],
    ['fracionado', 30.42],
    ['acima do inteiro seguro', Number.MAX_SAFE_INTEGER + 1],
    ...VALORES_QUE_NAO_SAO_NUMERO,
  ])('recusa %s', (_caso, informado) => {
    expect(criarDias(informado)).toEqual({ ok: false, erro: { codigo: 'dias_invalidos', informado } });
  });
});

describe('D-043 · ENG-021 · zero negativo vira zero, para a tela nunca mostrar "-0"', () => {
  it.each([
    ['Fracao', criarFracao],
    ['Cabecas', criarCabecas],
    ['Dias', criarDias],
  ])('%s guarda -0 como 0', (_caso, criar) => {
    const resultado = criar(-0);

    expect(resultado.ok && Object.is(resultado.valor, 0)).toBe(true);
  });
});
