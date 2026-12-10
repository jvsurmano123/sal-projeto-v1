import { describe, expect, it } from 'vitest';
import {
  classificarPeloIndicador,
  INDICADORES_DO_MAPA,
  legendaDoIndicador,
  rotuloDoIndicador,
  type EntradaDoIndicador,
} from './indicadoresDoMapa.ts';

const SEM_DADO: EntradaDoIndicador = {
  relacaoCargaSuporte: null,
  condicao: null,
  infestacao: null,
  diasDeDescanso: null,
  lote: null,
};

function entrada(informado: Partial<EntradaDoIndicador>): EntradaDoIndicador {
  return { ...SEM_DADO, ...informado };
}

describe('D-203 · o mapa pinta cada pasto pelo indicador escolhido, com cor e palavra', () => {
  it('oferece os cinco indicadores da decisão', () => {
    expect(INDICADORES_DO_MAPA.map(({ indicador }) => indicador)).toEqual([
      'lotacao',
      'condicao',
      'invasoras',
      'descanso',
      'lote',
    ]);
    expect(rotuloDoIndicador('lotacao')).toBe('Lotação × suporte');
  });

  it('lotação × suporte usa as faixas da D-912: verde até 1, amarelo até 1,1, vermelho acima', () => {
    expect(classificarPeloIndicador('lotacao', entrada({ relacaoCargaSuporte: 0.98 }))).toEqual({
      cor: 'verde',
      palavra: 'Dentro do suporte',
    });
    expect(classificarPeloIndicador('lotacao', entrada({ relacaoCargaSuporte: 1.05 }))).toEqual({
      cor: 'amarelo',
      palavra: 'Atenção',
    });
    expect(classificarPeloIndicador('lotacao', entrada({ relacaoCargaSuporte: 1.3 }))).toEqual({
      cor: 'vermelho',
      palavra: 'Acima do suporte',
    });
  });

  it('lotação sem suporte calculado pinta de vermelho, e não de verde', () => {
    expect(classificarPeloIndicador('lotacao', SEM_DADO)).toEqual({ cor: 'vermelho', palavra: 'Sem suporte' });
  });

  it.each([
    ['boa', 'verde', 'Boa'],
    ['media', 'amarelo', 'Média'],
    ['ruim', 'vermelho', 'Ruim'],
  ] as const)('condição %s pinta %s com a palavra %s', (condicao, cor, palavra) => {
    expect(classificarPeloIndicador('condicao', entrada({ condicao }))).toEqual({ cor, palavra });
  });

  it.each([
    [0, 'verde', 'Baixa (0–1)'],
    [1, 'verde', 'Baixa (0–1)'],
    [2, 'amarelo', 'Média (2–3)'],
    [3, 'amarelo', 'Média (2–3)'],
    [4, 'vermelho', 'Alta (4–5)'],
    [5, 'vermelho', 'Alta (4–5)'],
  ] as const)('infestação %s pinta %s com a palavra %s', (infestacao, cor, palavra) => {
    expect(classificarPeloIndicador('invasoras', entrada({ infestacao }))).toEqual({ cor, palavra });
  });

  it.each([
    [null, 'verde', 'Livre'],
    [0, 'verde', 'Livre'],
    [1, 'amarelo', 'Em descanso'],
    [30, 'amarelo', 'Em descanso'],
    [31, 'vermelho', 'Descanso longo'],
  ] as const)('descanso de %s dias pinta %s com a palavra %s', (diasDeDescanso, cor, palavra) => {
    expect(classificarPeloIndicador('descanso', entrada({ diasDeDescanso }))).toEqual({ cor, palavra });
  });

  it('lote presente pinta verde e pasto sem lote pinta cinza', () => {
    expect(classificarPeloIndicador('lote', entrada({ lote: 'Lote A' }))).toEqual({
      cor: 'verde',
      palavra: 'Com lote',
    });
    expect(classificarPeloIndicador('lote', SEM_DADO)).toEqual({ cor: 'cinza', palavra: 'Sem lote' });
  });

  it('todo indicador tem legenda com palavra em cada faixa, nunca só a cor', () => {
    for (const { indicador } of INDICADORES_DO_MAPA) {
      const legenda = legendaDoIndicador(indicador);
      expect(legenda.length).toBeGreaterThan(0);
      expect(legenda.every((faixa) => faixa.palavra.trim() !== '')).toBe(true);
    }
  });

  it('sem avaliação pinta de cinza e diz "sem avaliação", e nunca um valor inventado', () => {
    expect(classificarPeloIndicador('condicao', SEM_DADO)).toEqual({ cor: 'cinza', palavra: 'Sem avaliação' });
    expect(classificarPeloIndicador('invasoras', SEM_DADO)).toEqual({ cor: 'cinza', palavra: 'Sem avaliação' });
    expect(classificarPeloIndicador('invasoras', entrada({ infestacao: -1 }))).toEqual({
      cor: 'cinza',
      palavra: 'Sem avaliação',
    });
  });
});
