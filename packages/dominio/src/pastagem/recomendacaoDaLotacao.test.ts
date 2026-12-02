import { describe, expect, it } from 'vitest';
import { validarRecomendacaoDaLotacao } from './recomendacaoDaLotacao.ts';

const GERAL = 'Tirar 20 garrotes do Pasto 01 e vedar o Pasto 36 até as águas.';

describe('D-099 · a recomendação de manejo é escrita pelo consultor, geral e por pasto', () => {
  it('aceita a recomendação geral com recomendações por pasto', () => {
    const recomendacao = { geral: GERAL, porPasto: [{ pastoId: 'pasto-01', texto: 'Diminuir 20 cabeças.' }] };

    expect(validarRecomendacaoDaLotacao(recomendacao)).toEqual({ ok: true, valor: recomendacao });
  });

  it.each(['', '   '])('recusa publicar sem a recomendação geral (%j)', (geral) => {
    expect(validarRecomendacaoDaLotacao({ geral, porPasto: [] })).toEqual({
      ok: false,
      erro: { codigo: 'recomendacao_geral_vazia' },
    });
  });

  it('recusa recomendação de pasto em branco, dizendo qual pasto', () => {
    expect(validarRecomendacaoDaLotacao({ geral: GERAL, porPasto: [{ pastoId: 'pasto-17', texto: ' ' }] })).toEqual({
      ok: false,
      erro: { codigo: 'recomendacao_do_pasto_vazia', pastoId: 'pasto-17' },
    });
  });

  it('recusa duas recomendações para o mesmo pasto', () => {
    const porPasto = [
      { pastoId: 'pasto-01', texto: 'Diminuir 20 cabeças.' },
      { pastoId: 'pasto-01', texto: 'Vedar.' },
    ];

    expect(validarRecomendacaoDaLotacao({ geral: GERAL, porPasto })).toEqual({
      ok: false,
      erro: { codigo: 'pasto_repetido_na_recomendacao', pastoId: 'pasto-01' },
    });
  });
});
