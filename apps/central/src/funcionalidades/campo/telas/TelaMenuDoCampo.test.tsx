import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../testes/renderizarNoCampo.tsx';
import { renderizarMenu } from '../testes/renderizarProntidao.tsx';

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

  it.each(['recusado', 'rejeitado'] as const)('%s conta como problema, não como nada para enviar', async (situacao) => {
    renderizarMenu({ situacoes: [situacao] });
    const menu = await screen.findByRole('navigation', { name: 'Menu do campo' });
    expect(menu.textContent).toContain('1 com problema');
    expect(menu.textContent).not.toContain('Nada para enviar');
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

describe('SAA-240 · sair com lançamentos guardados', () => {
  const ENTRADA = 'Para enviar, entre de novo aqui com a sua conta.';
  it.each([
    [1, `Você tem 1 lançamento não enviado. Ele fica guardado neste aparelho. ${ENTRADA}`],
    [2, `Você tem 2 lançamentos não enviados. Eles ficam guardados neste aparelho. ${ENTRADA}`],
  ])('com %i, explica como sobem', async (quantos, texto) => {
    renderizarMenu({ situacoes: Array.from({ length: quantos }, () => 'aguardando_envio' as const) });
    expect(await screen.findByText(texto)).toBeTruthy();
  });

  it('sem pendentes não avisa nada', async () => {
    renderizarMenu();
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeTruthy();
    expect(screen.queryByText(/não enviado/)).toBeNull();
  });
});
