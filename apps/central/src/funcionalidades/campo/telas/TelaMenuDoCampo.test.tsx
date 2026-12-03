import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../testes/renderizarNoCampo.tsx';

afterEach(() => {
  document.documentElement.classList.remove('dark');
  window.localStorage.clear();
});

describe('menu do campo', () => {
  it('mostra quem está no campo, a prontidão e as pendências', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/menu`, perfil: 'capataz' });
    const menu = await screen.findByRole('navigation', { name: 'Menu do campo' });
    expect(menu.textContent).toContain('Pronto para o campo');
    expect(menu.textContent).toContain('Nada para enviar');
    expect(screen.getByRole('link', { name: 'Fechar o menu' })).toBeTruthy();
  });

  it('D-402 · o tema escuro é escolha do usuário e fica guardado', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/menu` });
    fireEvent.click(await screen.findByRole('button', { name: 'Escuro' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: 'Escuro' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Claro' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});

describe('T-502 · pronto para o campo', () => {
  it('lista os dados no aparelho e as checagens do celular', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/pronto` });
    expect(await screen.findByRole('heading', { name: 'Dados no aparelho' })).toBeTruthy();
    expect(screen.getByText('Pastos')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'App offline' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Proteção dos dados' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ver ›' })).toBeTruthy();
  });
});
