import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { Flags } from './flags';
import { montarRotas } from './rotas';

function abrir(caminho: string, flags: Flags) {
  render(<RouterProvider router={createMemoryRouter(montarRotas(flags), { initialEntries: [caminho] })} />);
}

describe('D-732 · ENG-017 · rotas da Central atrás da flag de cada bloco', () => {
  it('a raiz abre o início da Central', async () => {
    abrir('/', { blocoCampo: 'desligada' });

    expect(await screen.findByRole('heading', { name: 'Central Máxima' })).toBeTruthy();
  });

  it('com a flag do Bloco 2 desligada, /campo não existe e cai na página não encontrada', async () => {
    abrir('/campo', { blocoCampo: 'desligada' });

    expect(await screen.findByRole('heading', { name: 'Página não encontrada' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Campo' })).toBeNull();
  });

  it('com a flag do Bloco 2 ligada, /campo abre o início do campo', async () => {
    abrir('/campo', { blocoCampo: 'ligada' });

    expect(await screen.findByRole('heading', { name: 'Campo' })).toBeTruthy();
  });

  it('endereço desconhecido mostra a página não encontrada com o caminho de volta ao início', async () => {
    abrir('/qualquer-coisa', { blocoCampo: 'desligada' });

    expect(await screen.findByRole('heading', { name: 'Página não encontrada' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href')).toBe('/');
  });
});
