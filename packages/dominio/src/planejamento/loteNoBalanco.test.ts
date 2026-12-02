import { describe, expect, it } from 'vitest';
import { cabecasDeTeste, curvaDeGanhoDeTeste, pesoMedioDeTeste } from '../testes/index.ts';
import { lotesNoBalancoDoAno } from './loteNoBalanco.ts';

const BOI = curvaDeGanhoDeTeste({
  ganhoAnualPorCabeca: 5.5,
  pesoDeSaidaEmQuilos: 525,
  distribuicaoMensal: [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15],
});

describe('spec 0006 F-03 · F-04 · lotesNoBalancoDoAno: cada linha da composição entra no ano civil com a curva do lote', () => {
  it('linha pesada entra com o peso dela, a curva da premissa e o mês inicial em janeiro', () => {
    const pesoMedio = pesoMedioDeTeste(450, 'pesagem');

    expect(lotesNoBalancoDoAno([{ categoria: 'boi_terminacao', cabecas: cabecasDeTeste(20), pesoMedio }], BOI)).toEqual(
      {
        lotes: [{ categoria: 'boi_terminacao', cabecas: 20, pesoMedio, curva: BOI, mesInicial: 1 }],
        cabecasARevisar: 0,
      },
    );
  });

  it('linha sem pesagem entra sem peso, para o balanço usar o peso de referência da categoria', () => {
    expect(lotesNoBalancoDoAno([{ categoria: 'garrote', cabecas: cabecasDeTeste(30) }], null)).toEqual({
      lotes: [{ categoria: 'garrote', cabecas: 30, curva: null, mesInicial: 1 }],
      cabecasARevisar: 0,
    });
  });

  it('cabeças com categoria a revisar ficam fora e são contadas', () => {
    const resultado = lotesNoBalancoDoAno(
      [
        { categoria: 'a_revisar', cabecas: cabecasDeTeste(15), pesoMedio: pesoMedioDeTeste(380, 'pesagem') },
        { categoria: 'novilha', cabecas: cabecasDeTeste(8) },
      ],
      null,
    );

    expect(resultado.lotes.map(({ categoria }) => categoria)).toEqual(['novilha']);
    expect(resultado.cabecasARevisar).toBe(15);
  });
});
