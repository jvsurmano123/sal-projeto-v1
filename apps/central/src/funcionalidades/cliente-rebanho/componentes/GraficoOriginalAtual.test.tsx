import type {
  DadosDaProjecaoDaTelaDeRebanho,
  OrigemDoPontoDaSerieDaTelaDeRebanho,
  PontoDaSerieDaTelaDeRebanho,
} from '@central/aplicacao';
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

function ponto(entrada: {
  readonly mes?: string;
  readonly atual: number | null;
  readonly original: number;
  readonly origem?: OrigemDoPontoDaSerieDaTelaDeRebanho;
}): PontoDaSerieDaTelaDeRebanho {
  return { mes: 'Jan', origem: 'real', ...entrada };
}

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
      <GraficoOriginalAtual
        projecao={{ ...BASE, serie: [ponto({ atual: 10, original: 10, origem: 'reprojetado' })] }}
      />,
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
          serie: [ponto({ mes: 'Jan', atual: 10, original: 10 }), ponto({ mes: 'Fev', atual: 10, original: 10 })],
        }}
      />,
    );
    for (const linha of container.querySelectorAll('polyline')) conferirPontos(linha.getAttribute('points') ?? '');
  });

  it('com o valor atual ausente, não desenha o ponto como zero e diz sem base', () => {
    const { container } = render(
      <GraficoOriginalAtual
        projecao={{ ...BASE, serie: [ponto({ atual: null, original: 100, origem: 'sem-base' })] }}
      />,
    );
    const linhas = container.querySelectorAll('polyline');
    expect(linhas).toHaveLength(1);
    conferirPontos(linhas[0]?.getAttribute('points') ?? '');
    const texto = container.textContent;
    expect(texto).toContain(SEM_BASE_PARA_COMPARAR);
    expect(texto).not.toContain('0 real');
    expect(texto).not.toContain('−0%');
    expect(texto).not.toContain('0%');
    expect(texto).not.toContain('⚠');
  });

  it('com o original zero ou ausente, nenhuma variação aparece e diz sem base', () => {
    const { container } = render(
      <GraficoOriginalAtual projecao={{ ...BASE, serie: [ponto({ atual: 10, original: 0 })] }} />,
    );
    expect(container.querySelectorAll('polyline')).toHaveLength(2);
    const texto = container.textContent;
    expect(texto).toContain(SEM_BASE_PARA_COMPARAR);
    expect(texto).not.toContain('−0%');
    expect(texto).not.toContain('0%');
    expect(texto).not.toContain('⚠');
  });

  it('com atual igual ao original, mostra 0% sem sinal de alerta', () => {
    const { container } = render(
      <GraficoOriginalAtual projecao={{ ...BASE, serie: [ponto({ atual: 110, original: 110 })] }} />,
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
      <GraficoOriginalAtual projecao={{ ...BASE, serie: [ponto({ atual: 110, original: 100 })] }} />,
    );
    const texto = container.textContent;
    expect(texto).toContain('110 real × 100 no original');
    expect(texto).toContain('⚠ +10%');
    expect(texto).not.toContain(SEM_BASE_PARA_COMPARAR);
  });

  it('com valor ausente ou original zero, o desvio não vira NaN', () => {
    const { container } = render(
      <GraficoOriginalAtual
        projecao={{
          ...BASE,
          serie: [
            ponto({ mes: 'Jan', atual: null, original: 0, origem: 'sem-base' }),
            ponto({ mes: 'Fev', atual: 10, original: 0 }),
          ],
        }}
      />,
    );
    for (const linha of container.querySelectorAll('polyline')) conferirPontos(linha.getAttribute('points') ?? '');
    expect(container.textContent).not.toContain('NaN');
  });
});

describe('A6.3 · o gráfico diz a origem de cada ponto e o mês de verdade', () => {
  it('desenha o reprojetado tracejado e com ≈', () => {
    const { container } = render(
      <GraficoOriginalAtual
        projecao={{ ...BASE, serie: [ponto({ atual: 120, original: 100, origem: 'reprojetado' })] }}
      />,
    );
    const reprojetado = container.querySelector('polyline[data-origem="reprojetado"]');
    expect(reprojetado?.getAttribute('stroke-dasharray')).toBe('3 3');
    expect(container.textContent).toContain('≈ reprojetado');
  });

  it('a legenda cita o mês atual de cada série e só as séries que existem', () => {
    const primeiro = render(
      <GraficoOriginalAtual
        projecao={{
          ...BASE,
          serie: [ponto({ mes: 'Jan', atual: 100, original: 100 }), ponto({ mes: 'Fev', atual: 100, original: 100 })],
          mesAtual: 0,
        }}
      />,
    );
    expect(primeiro.container.textContent).toContain('real até Jan');
    primeiro.unmount();
    const segundo = render(
      <GraficoOriginalAtual
        projecao={{
          ...BASE,
          serie: [ponto({ mes: 'Jan', atual: 100, original: 100 }), ponto({ mes: 'Mar', atual: 100, original: 100 })],
          mesAtual: 1,
        }}
      />,
    );
    expect(segundo.container.textContent).toContain('real até Mar');
    expect(segundo.container.textContent).not.toContain('≈ reprojetado');
    segundo.unmount();
    const semReal = render(
      <GraficoOriginalAtual
        projecao={{
          ...BASE,
          serie: [ponto({ mes: 'Jan', atual: null, original: 100, origem: 'sem-base' })],
        }}
      />,
    );
    expect(semReal.container.textContent).not.toContain('real até');
    expect(semReal.container.textContent).not.toContain('≈ reprojetado');
  });

  it('marca um mês válido isolado entre meses sem base', () => {
    const { container } = render(
      <GraficoOriginalAtual
        projecao={{
          ...BASE,
          serie: [
            ponto({ mes: 'Jan', atual: null, original: 100, origem: 'sem-base' }),
            ponto({ mes: 'Fev', atual: 100, original: 100 }),
            ponto({ mes: 'Mar', atual: null, original: 100, origem: 'sem-base' }),
          ],
          mesAtual: 1,
        }}
      />,
    );
    expect(container.querySelectorAll('circle')).toHaveLength(1);
  });
});
