import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { corDoToken } from '../testes/estilos';
import { CabecalhoDeTela, noPaper } from './CabecalhoDeTela';
import historias from './CabecalhoDeTela.stories';

afterEach(() => {
  cleanup();
});

describe('D-745 · DESIGN.md 4.3 · cabeçalho de tela do campo', () => {
  it('tem 60 px, título de 18 px 600 em foreground e traço inferior de 2 px', () => {
    render(
      <CabecalhoDeTela
        titulo="Lançar distribuição"
        subtitulo="Pasto Aroeira 3 · cocho 1 de 2"
        aoVoltar={() => undefined}
        aoAbrirComoFazer={() => undefined}
      />,
    );
    const cabecalho = screen.getByRole('banner');
    const titulo = screen.getByRole('heading', { level: 1, name: 'Lançar distribuição' });

    expect(cabecalho.getBoundingClientRect().height).toBe(60);
    expect(getComputedStyle(cabecalho).borderBottomWidth).toBe('2px');
    expect(getComputedStyle(cabecalho).borderBottomColor).toBe(corDoToken('--foreground'));
    expect(getComputedStyle(titulo).fontSize).toBe('18px');
    expect(getComputedStyle(titulo).fontWeight).toBe('600');
    expect(getComputedStyle(titulo).color).toBe(corDoToken('--foreground'));
    expect(screen.getByText('Pasto Aroeira 3 · cocho 1 de 2')).toBeVisible();
  });

  it('cresce com texto de duas linhas e reserva a área segura do topo', () => {
    render(
      <div style={{ width: 320 }}>
        <CabecalhoDeTela
          titulo="Lançar distribuição no cocho do retiro"
          subtitulo="Retiro Norte · Pasto Aroeira 3 · cocho 1 de 2"
          aoVoltar={() => undefined}
          aoAbrirComoFazer={() => undefined}
        />
      </div>,
    );
    const cabecalho = screen.getByRole('banner');

    expect(cabecalho.getBoundingClientRect().height).toBeGreaterThan(60);
    expect(cabecalho.className).toContain('pt-[env(safe-area-inset-top)]');
  });

  it('voltar e "Como fazer" são botões de 48 × 48 px com nome acessível', async () => {
    const aoVoltar = vi.fn();
    const aoAbrirComoFazer = vi.fn();
    render(<CabecalhoDeTela titulo="Lançar distribuição" aoVoltar={aoVoltar} aoAbrirComoFazer={aoAbrirComoFazer} />);

    for (const nome of ['Voltar', 'Como fazer']) {
      const botao = screen.getByRole('button', { name: nome });
      expect(botao.getBoundingClientRect().width).toBe(48);
      expect(botao.getBoundingClientRect().height).toBe(48);
    }
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Como fazer' }));

    expect(aoVoltar).toHaveBeenCalledTimes(1);
    expect(aoAbrirComoFazer).toHaveBeenCalledTimes(1);
  });

  it('sem "Como fazer" para a tela, o atalho não aparece', () => {
    render(<CabecalhoDeTela titulo="Sincronização" aoVoltar={() => undefined} />);

    expect(screen.queryByRole('button', { name: 'Como fazer' })).toBeNull();
  });
});

describe('ENG-166 · o cabeçalho cita o nó do Paper', () => {
  it('a história do Storybook usa o caminho do Paper como título', () => {
    expect(historias.title).toBe(noPaper);
  });
});
