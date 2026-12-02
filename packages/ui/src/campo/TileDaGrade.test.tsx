import { cleanup, render, screen } from '@testing-library/react';
import { Truck } from 'lucide-react';
import { afterEach, describe, expect, it } from 'vitest';

import { corDoToken } from '../testes/estilos';
import { noPaper, TileDaGrade } from './TileDaGrade';
import historias from './TileDaGrade.stories';

afterEach(() => {
  cleanup();
});

const tile = (nome: RegExp | string) => screen.getByRole('link', { name: nome });

const contadorDe = (elemento: HTMLElement) => {
  const contador = elemento.querySelector('[data-contador]');
  if (!(contador instanceof HTMLElement)) throw new Error('tile sem contador');
  return contador;
};

describe('D-842 · DESIGN.md 4.3 · tile da grade de módulos', () => {
  it('tem 112 px de altura, borda de 2 px em foreground, ícone de 32 px e rótulo de 16 px 600', () => {
    render(<TileDaGrade rotulo="Distribuição" icone={Truck} href="/campo/distribuicao" />);
    const elemento = tile('Distribuição');
    const estilo = getComputedStyle(elemento);
    const icone = elemento.querySelector('svg');
    const rotulo = getComputedStyle(screen.getByText('Distribuição'));

    expect(elemento.getBoundingClientRect().height).toBe(112);
    expect(estilo.borderTopWidth).toBe('2px');
    expect(estilo.borderTopStyle).toBe('solid');
    expect(estilo.borderTopColor).toBe(corDoToken('--foreground'));
    expect(estilo.borderRadius).toBe('0px');
    expect(icone?.getAttribute('width')).toBe('32');
    expect(icone?.getAttribute('aria-hidden')).toBe('true');
    expect(rotulo.fontSize).toBe('16px');
    expect(rotulo.fontWeight).toBe('600');
    expect(elemento.getAttribute('href')).toBe('/campo/distribuicao');
  });

  it('o contador no canto mostra as pendências a fazer em âmbar e entra no nome acessível', () => {
    render(
      <TileDaGrade
        rotulo="Distribuição"
        icone={Truck}
        href="/campo/distribuicao"
        pendencias={{ quantidade: 7, situacao: 'a_fazer' }}
      />,
    );
    const contador = contadorDe(tile('Distribuição, 7 a fazer'));

    expect(contador.textContent).toBe('7');
    expect(contador.getAttribute('aria-hidden')).toBe('true');
    expect(getComputedStyle(contador).backgroundColor).toBe(corDoToken('--status-warning'));
    expect(getComputedStyle(contador).borderRadius).not.toBe('0px');
    expect(contador.getBoundingClientRect().height).toBe(24);
  });

  it('pendências atrasadas aparecem em vermelho', () => {
    render(
      <TileDaGrade
        rotulo="Ações"
        icone={Truck}
        href="/campo/acoes"
        pendencias={{ quantidade: 2, situacao: 'atrasado' }}
      />,
    );

    expect(getComputedStyle(contadorDe(tile('Ações, 2 atrasadas'))).backgroundColor).toBe(
      corDoToken('--status-danger'),
    );
  });

  it('sem pendências não mostra contador', () => {
    render(
      <TileDaGrade
        rotulo="Batida"
        icone={Truck}
        href="/campo/batida"
        pendencias={{ quantidade: 0, situacao: 'a_fazer' }}
      />,
    );

    expect(tile('Batida').querySelector('[data-contador]')).toBeNull();
  });

  it('D-603 · indisponível offline fica tracejado, diz "só online" e não navega', () => {
    render(<TileDaGrade rotulo="POP" icone={Truck} href="/campo/pop" indisponivel="só online" />);
    const elemento = tile('POP, só online');
    const estilo = getComputedStyle(elemento);

    expect(elemento.getAttribute('aria-disabled')).toBe('true');
    expect(elemento.hasAttribute('href')).toBe(false);
    expect(estilo.borderTopStyle).toBe('dashed');
    expect(estilo.borderTopColor).toBe(corDoToken('--input'));
    expect(screen.getByText('só online')).toBeVisible();
  });

  it('D-745 · o alvo de toque tem pelo menos 48 px de largura', () => {
    render(
      <div className="flex w-90 gap-2 p-4">
        <TileDaGrade rotulo="Distribuição" icone={Truck} href="/a" />
        <TileDaGrade rotulo="Batida" icone={Truck} href="/b" />
        <TileDaGrade rotulo="Estoque" icone={Truck} href="/c" />
      </div>,
    );

    for (const nome of ['Distribuição', 'Batida', 'Estoque']) {
      expect(tile(nome).getBoundingClientRect().width).toBeGreaterThanOrEqual(48);
    }
  });
});

describe('ENG-166 · o tile cita o nó do Paper', () => {
  it('a história do Storybook usa o caminho do Paper como título', () => {
    expect(historias.title).toBe(noPaper);
  });
});
