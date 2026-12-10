import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { corDoToken } from '../testes/estilos';
import { noPaper, RodapeDoFormulario } from './RodapeDoFormulario';
import historias from './RodapeDoFormulario.stories';

afterEach(() => {
  cleanup();
});

describe('D-655 · DESIGN.md 4.3 · rodapé do formulário de campo: voz + botão principal', () => {
  it('o botão de voz é um círculo dourado de 60 px e o principal tem 72 px', () => {
    render(<RodapeDoFormulario aoFalar={() => undefined} aoSalvar={() => undefined} rotulo="Salvar · 7 sacos" />);
    const voz = screen.getByRole('button', { name: 'Lançar falando' });
    const salvar = screen.getByRole('button', { name: 'Salvar · 7 sacos' });

    expect(voz.getBoundingClientRect().width).toBe(60);
    expect(voz.getBoundingClientRect().height).toBe(60);
    expect(getComputedStyle(voz).backgroundColor).toBe(corDoToken('--accent'));
    expect(getComputedStyle(voz).borderRadius).not.toBe('0px');
    expect(salvar.getBoundingClientRect().height).toBe(72);
    expect(getComputedStyle(salvar).backgroundColor).toBe(corDoToken('--primary'));
  });

  it('os dois botões disparam as próprias ações', async () => {
    const aoFalar = vi.fn();
    const aoSalvar = vi.fn();
    render(<RodapeDoFormulario aoFalar={aoFalar} aoSalvar={aoSalvar} rotulo="Salvar · 7 sacos" />);

    await userEvent.click(screen.getByRole('button', { name: 'Lançar falando' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar · 7 sacos' }));

    expect(aoFalar).toHaveBeenCalledTimes(1);
    expect(aoSalvar).toHaveBeenCalledTimes(1);
  });

  it('DESIGN.md 4.1 · desabilitado diz o que falta e não salva', async () => {
    const aoSalvar = vi.fn();
    render(
      <RodapeDoFormulario
        aoFalar={() => undefined}
        aoSalvar={aoSalvar}
        rotulo="Salvar · 7 sacos"
        oQueFalta="Informe a quantidade"
      />,
    );
    const botao = screen.getByRole('button', { name: 'Informe a quantidade' });

    expect(botao.getAttribute('aria-disabled')).toBe('true');

    await userEvent.click(botao, { force: true });

    expect(aoSalvar).not.toHaveBeenCalled();
  });

  it('DESIGN.md 4.1 · o botão desabilitado ignora Enter e Espaço', async () => {
    const aoSalvar = vi.fn();
    render(
      <RodapeDoFormulario
        aoFalar={() => undefined}
        aoSalvar={aoSalvar}
        rotulo="Salvar · 7 sacos"
        oQueFalta="Informe a quantidade"
      />,
    );
    const botao = screen.getByRole('button', { name: 'Informe a quantidade' });

    expect(botao.getAttribute('aria-disabled')).toBe('true');

    botao.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');

    expect(aoSalvar).not.toHaveBeenCalled();
  });

  it('D-733 · salvando mostra "Salvando no aparelho…" e a confirmação mostra o que foi salvo', () => {
    const { rerender } = render(
      <RodapeDoFormulario aoFalar={() => undefined} aoSalvar={() => undefined} rotulo="Salvar · 7 sacos" carregando />,
    );
    expect(screen.getByRole('button', { name: 'Salvando no aparelho…' })).toBeVisible();

    rerender(
      <RodapeDoFormulario
        aoFalar={() => undefined}
        aoSalvar={() => undefined}
        rotulo="Salvar · 7 sacos"
        confirmacao="Salvo · 7 sacos"
      />,
    );
    expect(screen.getByRole('button', { name: 'Salvo · 7 sacos' })).toBeVisible();
  });
});

describe('ENG-166 · o rodapé cita o nó do Paper', () => {
  it('a história do Storybook usa o caminho do Paper como título', () => {
    expect(historias.title).toBe(noPaper);
  });
});
