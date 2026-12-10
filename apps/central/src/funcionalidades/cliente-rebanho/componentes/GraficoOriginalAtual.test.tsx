import type { DadosDaProjecaoDaTelaDeRebanho } from '@central/aplicacao';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GraficoOriginalAtual } from './GraficoOriginalAtual.tsx';

const BASE: DadosDaProjecaoDaTelaDeRebanho = {
  documento: 'Projeção de rebanho',
  versaoBase: 1,
  detalheDaBase: 'versão 1',
  editando: '2026',
  ano: 2026,
  revisao: 1,
  meses: ['Jan'],
  epocas: ['aguas'],
  indices: [],
  categorias: [],
  alteradas: [],
  movimentos: [],
  serie: [],
  mesAtual: 0,
  anoOriginal: '2025',
};

function conferirPontos(pontos: string) {
  expect(pontos).not.toContain('NaN');
  for (const par of pontos.split(' ')) {
    const [x, y] = par.split(',');
    expect(Number.isFinite(Number(x))).toBe(true);
    expect(Number.isFinite(Number(y))).toBe(true);
  }
}

describe('T-212 · o gráfico da projeção não escreve NaN no SVG', () => {
  it('com um único ponto, usa o centro e não divide por zero', () => {
    const { container } = render(
      <GraficoOriginalAtual projecao={{ ...BASE, serie: [{ mes: 'Jan', atual: 10, original: 10 }] }} />,
    );
    const linhas = container.querySelectorAll('polyline');
    expect(linhas).toHaveLength(2);
    for (const linha of linhas) conferirPontos(linha.getAttribute('points') ?? '');
  });

  it('com a série toda no mesmo valor, usa a linha do meio', () => {
    const { container } = render(
      <GraficoOriginalAtual
        projecao={{
          ...BASE,
          serie: [
            { mes: 'Jan', atual: 10, original: 10 },
            { mes: 'Fev', atual: 10, original: 10 },
          ],
        }}
      />,
    );
    for (const linha of container.querySelectorAll('polyline')) conferirPontos(linha.getAttribute('points') ?? '');
  });

  it('com valor inválido ou original zero, o desvio não vira NaN', () => {
    const { container } = render(
      <GraficoOriginalAtual
        projecao={{
          ...BASE,
          serie: [
            { mes: 'Jan', atual: Number.NaN, original: 0 },
            { mes: 'Fev', atual: 10, original: 0 },
          ],
        }}
      />,
    );
    for (const linha of container.querySelectorAll('polyline')) conferirPontos(linha.getAttribute('points') ?? '');
    expect(container.textContent).not.toContain('NaN');
  });
});
