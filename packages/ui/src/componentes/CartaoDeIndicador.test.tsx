import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { corDoToken, emularMovimentoReduzido } from '../testes/estilos';
import {
  CartaoDeIndicador,
  EsqueletoDoCartaoDeIndicador,
  noPaper,
  type SemaforoDoIndicador,
} from './CartaoDeIndicador';
import historias from './CartaoDeIndicador.stories';

const SEMAFOROS: ReadonlyArray<readonly [SemaforoDoIndicador, string]> = [
  ['ok', 'Na meta'],
  ['warning', 'Atenção'],
  ['danger', 'Crítico'],
];

const cartao = () => screen.getByRole('link');

afterEach(async () => {
  cleanup();
  await emularMovimentoReduzido('no-preference');
});

describe('DESIGN.md 4.2 · cartão de indicador com faixa de 3 px na cor do status', () => {
  it.each(SEMAFOROS)('%s tem faixa superior de 3 px, selo "%s" e variação na cor do status', (situacao, palavra) => {
    render(
      <CartaoDeIndicador
        rotulo="Consumo real · out"
        href="#consumo"
        indicador={{ situacao, valor: '182', unidade: 'g/cab/dia', detalhe: { variacao: '−9%', texto: 'vs alvo 200' } }}
      />,
    );
    const estilo = getComputedStyle(cartao());

    expect(estilo.borderTopWidth).toBe('3px');
    expect(estilo.borderTopStyle).toBe('solid');
    expect(estilo.borderTopColor).toBe(corDoToken(`--status-${situacao}`));
    expect(screen.getByText(palavra)).toBeTruthy();
    expect(getComputedStyle(screen.getByText('−9%')).color).toBe(corDoToken(`--status-${situacao}`));
  });

  it('o valor é tabular, de 32 px 600, e a unidade vem menor em muted-foreground', () => {
    render(
      <CartaoDeIndicador
        rotulo="GMD"
        href="#gmd"
        indicador={{ situacao: 'ok', valor: '0,412', unidade: 'kg/cab/dia' }}
      />,
    );
    const valor = getComputedStyle(screen.getByText('0,412'));
    const unidade = getComputedStyle(screen.getByText('kg/cab/dia'));

    expect(valor.fontSize).toBe('32px');
    expect(valor.fontWeight).toBe('600');
    expect(valor.fontVariantNumeric).toBe('tabular-nums');
    expect(unidade.fontSize).toBe('14px');
    expect(unidade.color).toBe(corDoToken('--muted-foreground'));
  });

  it('o cartão tem cantos retos e fundo card', () => {
    render(<CartaoDeIndicador rotulo="GMD" href="#gmd" indicador={{ situacao: 'ok', valor: '1', unidade: 'kg' }} />);

    expect(getComputedStyle(cartao()).borderRadius).toBe('0px');
    expect(getComputedStyle(cartao()).backgroundColor).toBe(corDoToken('--card'));
  });
});

describe('D-164 · o cartão inteiro é clicável e abre o detalhe', () => {
  it('o cartão é um link com o rótulo e o valor', () => {
    render(
      <CartaoDeIndicador rotulo="GMD" href="#gmd" indicador={{ situacao: 'ok', valor: '0,412', unidade: 'kg' }} />,
    );

    expect(cartao().getAttribute('href')).toBe('#gmd');
    expect(cartao().textContent).toContain('GMD');
    expect(cartao().textContent).toContain('0,412');
  });
});

describe('D-043 · D-140 · estimado tem borda tracejada e "≈" no número', () => {
  it('estimado mostra "≈", a explicação e o selo Estimado, com borda tracejada', () => {
    render(
      <CartaoDeIndicador
        rotulo="Lotação · fazenda"
        href="#lotacao"
        indicador={{ situacao: 'estimated', valor: '0,94', unidade: 'UA/ha', explicacao: '3 de 11 lotes sem pesagem' }}
      />,
    );
    const estilo = getComputedStyle(cartao());

    expect(screen.getByText('≈ 0,94')).toBeTruthy();
    expect(screen.getByText('3 de 11 lotes sem pesagem')).toBeTruthy();
    expect(screen.getByText('Estimado')).toBeTruthy();
    expect(estilo.borderTopStyle).toBe('dashed');
    expect(estilo.borderTopWidth).toBe('1px');
    expect(estilo.borderTopColor).toBe(corDoToken('--muted-foreground'));
  });
});

describe('D-043 · sem base mostra "sem pesagem" e a ação, nunca um número inventado', () => {
  it('sem base não tem valor, nem selo, e oferece a ação que resolve', () => {
    render(
      <CartaoDeIndicador
        rotulo="Peso médio do lote"
        href="#pesagem"
        indicador={{ situacao: 'sem-base', semBase: 'sem pesagem', acao: 'Lançar pesagem' }}
      />,
    );

    expect(getComputedStyle(screen.getByText('sem pesagem')).color).toBe(corDoToken('--muted-foreground'));
    expect(getComputedStyle(screen.getByText('Lançar pesagem →')).color).toBe(corDoToken('--primary'));
    expect(cartao().querySelector('[data-estado]')).toBeNull();
    expect(cartao().textContent).not.toMatch(/\d/);
    expect(getComputedStyle(cartao()).borderTopColor).toBe(corDoToken('--border'));
  });
});

describe('DESIGN.md 4.1 · ENG-059 · esqueleto do cartão carregando', () => {
  it('o esqueleto anuncia o carregamento e pulsa em 1,5 s', () => {
    render(<EsqueletoDoCartaoDeIndicador />);
    const esqueleto = screen.getByRole('status', { name: 'Carregando indicador' });

    expect(getComputedStyle(esqueleto).animationName).toBe('pulse');
    expect(getComputedStyle(esqueleto).animationDuration).toBe('1.5s');
  });

  it('com movimento reduzido, o esqueleto fica parado', async () => {
    await emularMovimentoReduzido('reduce');
    render(<EsqueletoDoCartaoDeIndicador />);

    expect(getComputedStyle(screen.getByRole('status')).animationName).toBe('none');
  });
});

describe('ENG-166 · o cartão cita o nó do Paper', () => {
  it('a história do Storybook usa o caminho do Paper como título', () => {
    expect(historias.title).toBe(noPaper);
  });
});
