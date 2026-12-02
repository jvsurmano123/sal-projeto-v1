import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import { cabecasDeTeste, pesoMedioDeTeste } from '../testes/index.ts';
import type { OrigemDoPeso } from './pesoMedio.ts';
import { pesoMedioPonderado } from './pesoMedioPonderado.ts';

const CASAS_DA_TOLERANCIA_DOS_CASOS_DOURADOS = 6;

function parcela(cabecas: number, quilos: number, origem: OrigemDoPeso = 'pesagem') {
  return { cabecas: cabecasDeTeste(cabecas), pesoMedio: pesoMedioDeTeste(quilos, origem) };
}

function sucessoDe<T, E>(resultado: Resultado<T, E>): T {
  if (!resultado.ok) {
    throw new ErroInterno('O teste esperava sucesso');
  }
  return resultado.valor;
}

describe('D-061 · spec 0005 (3.3) · pesoMedioPonderado soma cabeças × peso e divide pelas cabeças', () => {
  it('CD-06 · 126 × 306 kg + 20 × 450 kg = 146 cab, 47.556 kg e 325,726 kg', () => {
    const ponderado = sucessoDe(pesoMedioPonderado([parcela(126, 306), parcela(20, 450)]));

    expect(ponderado.cabecas).toBe(146);
    expect(ponderado.quilosDePesoVivo).toBe(47556);
    expect(ponderado.pesoMedio.quilos).toBeCloseTo(325.726027, CASAS_DA_TOLERANCIA_DOS_CASOS_DOURADOS);
    expect(ponderado.pesoMedio.origem).toBe('pesagem');
  });

  it('CD-07 · 7 lotes da fazenda = 447 cab, 145.314 kg e 325,087 kg', () => {
    const pesoDoModulo1 = 325.7260273972603;
    const pesoDoModulo2 = 273.587786259542;
    const ponderado = sucessoDe(
      pesoMedioPonderado([
        parcela(126, pesoDoModulo1),
        parcela(20, pesoDoModulo1),
        parcela(111, pesoDoModulo2),
        parcela(20, pesoDoModulo2),
        parcela(8, 296),
        parcela(75, 330),
        parcela(87, 400),
      ]),
    );

    expect(ponderado.cabecas).toBe(447);
    expect(ponderado.quilosDePesoVivo).toBeCloseTo(145314, CASAS_DA_TOLERANCIA_DOS_CASOS_DOURADOS);
    expect(ponderado.pesoMedio.quilos).toBeCloseTo(325.087248, CASAS_DA_TOLERANCIA_DOS_CASOS_DOURADOS);
    expect(ponderado.pesoMedio.origem).toBe('pesagem');
  });

  it('uma parcela só devolve o próprio peso', () => {
    expect(pesoMedioPonderado([parcela(40, 380)])).toEqual({
      ok: true,
      valor: { cabecas: 40, quilosDePesoVivo: 15200, pesoMedio: { quilos: 380, origem: 'pesagem' } },
    });
  });

  it('parcela sem cabeças não pesa na média', () => {
    expect(pesoMedioPonderado([parcela(0, 900), parcela(10, 300)])).toEqual({
      ok: true,
      valor: { cabecas: 10, quilosDePesoVivo: 3000, pesoMedio: { quilos: 300, origem: 'pesagem' } },
    });
  });
});

describe('D-043 · D-140 · peso médio ponderado com peso estimado sai estimado', () => {
  it('basta uma parcela estimada para a média sair estimada', () => {
    expect(pesoMedioPonderado([parcela(126, 306), parcela(20, 450, 'estimado')])).toMatchObject({
      ok: true,
      valor: { pesoMedio: { origem: 'estimado' } },
    });
  });

  it('parcela estimada sem cabeças não contamina a origem', () => {
    expect(pesoMedioPonderado([parcela(0, 450, 'estimado'), parcela(20, 450)])).toMatchObject({
      ok: true,
      valor: { pesoMedio: { origem: 'pesagem' } },
    });
  });
});

describe('ENG-031 · D-043 · sem cabeças não há peso médio', () => {
  it('lista vazia devolve sem_cabecas, nunca um peso inventado', () => {
    expect(pesoMedioPonderado([])).toEqual({ ok: false, erro: { codigo: 'sem_cabecas' } });
  });

  it('parcelas só com zero cabeças devolvem sem_cabecas', () => {
    expect(pesoMedioPonderado([parcela(0, 300), parcela(0, 450)])).toEqual({
      ok: false,
      erro: { codigo: 'sem_cabecas' },
    });
  });
});
