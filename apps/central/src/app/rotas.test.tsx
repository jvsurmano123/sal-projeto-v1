import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, SESSAO_DO_CONSULTOR } from './cenarioDeTeste';

describe('D-732 · ENG-017 · rotas da Central atrás da flag de cada bloco', () => {
  it('a raiz abre o início da Central para quem entrou', async () => {
    abrirCentral(SESSAO_DO_CONSULTOR);

    expect(await screen.findByRole('heading', { name: 'Central Máxima' })).toBeTruthy();
  });

  it('com a flag do Bloco 2 desligada, /campo não existe e cai na página não encontrada', async () => {
    abrirCentral({ ...SESSAO_DO_CONSULTOR, caminho: '/campo' });

    expect(await screen.findByRole('heading', { name: 'Página não encontrada' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Campo' })).toBeNull();
  });

  it('com a flag do Bloco 2 ligada, /campo abre o portão do campo fora do portão da Central', async () => {
    abrirCentral({ caminho: '/campo', flags: { blocoCampo: 'ligada', nucleo: 'desligada' } });

    expect(await screen.findByText('O aparelho ainda não tem os dados da fazenda')).toBeTruthy();
  });

  it('endereço desconhecido mostra a página não encontrada com o caminho de volta ao início', async () => {
    abrirCentral({ ...SESSAO_DO_CONSULTOR, caminho: '/qualquer-coisa' });

    expect(await screen.findByRole('heading', { name: 'Página não encontrada' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href')).toBe('/');
  });
});
