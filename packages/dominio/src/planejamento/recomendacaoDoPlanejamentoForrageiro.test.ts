import { describe, expect, it } from 'vitest';
import { validarRecomendacaoDoPlanejamentoForrageiro } from './recomendacaoDoPlanejamentoForrageiro.ts';

describe('D-106 · validarRecomendacaoDoPlanejamentoForrageiro: a recomendação é texto do consultor', () => {
  it('aceita o texto escrito pelo consultor', () => {
    const texto = 'Plantar 0,7 ha de milho para silagem e vender os bois de terminação até abril.';

    expect(validarRecomendacaoDoPlanejamentoForrageiro(texto)).toEqual({ ok: true, valor: texto });
  });

  it.each(['', '   ', '\n\t'])('recusa recomendação em branco (%j)', (texto) => {
    expect(validarRecomendacaoDoPlanejamentoForrageiro(texto)).toEqual({
      ok: false,
      erro: { codigo: 'recomendacao_vazia' },
    });
  });
});
