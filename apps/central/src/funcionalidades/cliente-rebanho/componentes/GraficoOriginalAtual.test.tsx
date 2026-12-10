import type { DadosDaProjecaoDaTelaDeRebanho } from '@central/aplicacao';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SEM_BASE_PARA_COMPARAR } from '../textos.ts';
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

  it('com o valor atual inválido, não desenha o ponto como zero e diz sem base', () => {
    const { container } = render(
      <GraficoOriginalAtual projecao={{ ...BASE, serie: [{ mes: 'Jan', atual: Number.NaN, original: 100 }] }} />,
    );
    const linhas = container.querySelectorAll('polyline');
    expect(linhas).toHaveLength(1);
    conferirPontos(linhas[0]?.getAttribute('points') ?? '');
    const texto = container.textContent;
    expect(texto.split(SEM_BASE_PARA_COMPARAR)).toHaveLength(3);
    expect(texto).not.toContain('0 real');
    expect(texto).not.toContain('−0%');
    expect(texto).not.toContain('0%');
    expect(texto).not.toContain('⚠');
  });

  it('com o original zero ou ausente, nenhuma variação aparece e diz sem base', () => {
    const { container } = render(
      <GraficoOriginalAtual projecao={{ ...BASE, serie: [{ mes: 'Jan', atual: 10, original: 0 }] }} />,
    );
    expect(container.querySelectorAll('polyline')).toHaveLength(2);
    const texto = container.textContent;
    expect(texto.split(SEM_BASE_PARA_COMPARAR)).toHaveLength(3);
    expect(texto).toContain('10 real · sem base para comparar');
    expect(texto).not.toContain('−0%');
    expect(texto).not.toContain('0%');
    expect(texto).not.toContain('⚠');
  });

  it('com atual igual ao original, mostra 0% sem sinal de alerta', () => {
    const { container } = render(
      <GraficoOriginalAtual projecao={{ ...BASE, serie: [{ mes: 'Jan', atual: 110, original: 110 }] }} />,
    );
    const texto = container.textContent;
    expect(texto).toContain('110 real × 110 no original');
    expect(texto).toContain('0%');
    expect(texto).not.toContain('−0%');
    expect(texto).not.toContain('+0%');
    expect(texto).not.toContain('⚠');
  });

  it('com valores válidos, mostra o real, o original e a variação', () => {
    const { container } = render(
      <GraficoOriginalAtual projecao={{ ...BASE, serie: [{ mes: 'Jan', atual: 110, original: 100 }] }} />,
    );
    const texto = container.textContent;
    expect(texto).toContain('110 real × 100 no original');
    expect(texto).toContain('⚠ +10%');
    expect(texto).not.toContain(SEM_BASE_PARA_COMPARAR);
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
