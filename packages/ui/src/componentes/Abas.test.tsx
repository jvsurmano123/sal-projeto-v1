import { cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

import { corCalculada, corDoToken } from '../testes/estilos';
import { Abas, noPaper, type Aba } from './Abas';
import historias from './Abas.stories';

const ABAS: readonly Aba[] = [
  { id: 'visao', rotulo: 'Visão' },
  { id: 'rebanho', rotulo: 'Rebanho' },
  { id: 'estoque', rotulo: 'Estoque', desabilitada: true },
  { id: 'planos', rotulo: 'Planos' },
];

function AbasDeTeste({ inicial }: { inicial: string }) {
  const [ativa, setAtiva] = useState(inicial);
  return (
    <Abas rotulo="Página do cliente" abas={ABAS} ativa={ativa} aoMudar={setAtiva}>
      <p>Conteúdo de {ativa}</p>
    </Abas>
  );
}

const aba = (nome: string) => screen.getByRole('tab', { name: nome });

const selecionada = () => screen.getAllByRole('tab').find((item) => item.getAttribute('aria-selected') === 'true');

afterEach(() => {
  cleanup();
});

describe('D-841 · abas com role="tablist"', () => {
  it('a lista de abas tem rótulo, cada aba é um tab e o painel aponta para a aba ativa', () => {
    render(<AbasDeTeste inicial="visao" />);
    const painel = screen.getByRole('tabpanel');

    expect(screen.getByRole('tablist', { name: 'Página do cliente' })).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(aba('Visão').getAttribute('aria-selected')).toBe('true');
    expect(painel.getAttribute('aria-labelledby')).toBe(aba('Visão').id);
    expect(aba('Visão').getAttribute('aria-controls')).toBe(painel.id);
  });

  it('só a aba ativa entra no Tab; as outras ficam fora da ordem do teclado', () => {
    render(<AbasDeTeste inicial="rebanho" />);

    expect(aba('Rebanho').tabIndex).toBe(0);
    expect(aba('Visão').tabIndex).toBe(-1);
    expect(aba('Planos').tabIndex).toBe(-1);
  });

  it('clicar numa aba troca o conteúdo', async () => {
    render(<AbasDeTeste inicial="visao" />);

    await userEvent.click(aba('Rebanho'));

    expect(selecionada()?.textContent).toBe('Rebanho');
    expect(screen.getByRole('tabpanel').textContent).toBe('Conteúdo de rebanho');
  });
});

describe('D-841 · setas ← → navegam entre as abas', () => {
  it('seta → vai para a próxima, ativa e leva o foco', async () => {
    render(<AbasDeTeste inicial="visao" />);
    aba('Visão').focus();

    await userEvent.keyboard('{ArrowRight}');

    expect(selecionada()?.textContent).toBe('Rebanho');
    expect(document.activeElement).toBe(aba('Rebanho'));
  });

  it('a seta pula a aba desabilitada', async () => {
    render(<AbasDeTeste inicial="rebanho" />);
    aba('Rebanho').focus();

    await userEvent.keyboard('{ArrowRight}');

    expect(selecionada()?.textContent).toBe('Planos');
  });

  it('as setas dão a volta nas pontas', async () => {
    render(<AbasDeTeste inicial="planos" />);
    aba('Planos').focus();

    await userEvent.keyboard('{ArrowRight}');
    expect(selecionada()?.textContent).toBe('Visão');

    await userEvent.keyboard('{ArrowLeft}');
    expect(selecionada()?.textContent).toBe('Planos');
  });

  it('Home e End vão para a primeira e a última aba', async () => {
    render(<AbasDeTeste inicial="rebanho" />);
    aba('Rebanho').focus();

    await userEvent.keyboard('{End}');
    expect(selecionada()?.textContent).toBe('Planos');

    await userEvent.keyboard('{Home}');
    expect(selecionada()?.textContent).toBe('Visão');
  });
});

describe('DESIGN.md 4.1 · aparência das abas', () => {
  it('a ativa tem texto 600 e traço inferior de 2 px primary; a inativa, muted-foreground com traço transparente', () => {
    render(<AbasDeTeste inicial="visao" />);
    const ativa = getComputedStyle(aba('Visão'));
    const inativa = getComputedStyle(aba('Rebanho'));

    expect(ativa.fontWeight).toBe('600');
    expect(ativa.borderBottomWidth).toBe('2px');
    expect(ativa.borderBottomColor).toBe(corDoToken('--primary'));
    expect(inativa.color).toBe(corDoToken('--muted-foreground'));
    expect(inativa.borderBottomColor).toBe(corCalculada('transparent'));
  });

  it('a desabilitada fica com 50% de opacidade e não pode ser escolhida', () => {
    render(<AbasDeTeste inicial="visao" />);

    expect(getComputedStyle(aba('Estoque')).opacity).toBe('0.5');
    expect(aba('Estoque').hasAttribute('disabled')).toBe(true);
  });

  it('o foco pelo teclado mostra o anel de 2 px na cor ring, por dentro da aba', async () => {
    render(<AbasDeTeste inicial="visao" />);

    await userEvent.tab();
    const estilo = getComputedStyle(aba('Visão'));

    expect(document.activeElement).toBe(aba('Visão'));
    expect(estilo.outlineStyle).toBe('solid');
    expect(estilo.outlineWidth).toBe('2px');
    expect(estilo.outlineColor).toBe(corDoToken('--ring'));
    expect(estilo.outlineOffset).toBe('-2px');
  });

  it('as abas têm cantos retos', () => {
    render(<AbasDeTeste inicial="visao" />);

    expect(getComputedStyle(aba('Visão')).borderRadius).toBe('0px');
  });
});

describe('ENG-166 · as abas citam o nó do Paper', () => {
  it('a história do Storybook usa o caminho do Paper como título', () => {
    expect(historias.title).toBe(noPaper);
  });
});
