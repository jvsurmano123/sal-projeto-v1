import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  abrirCentral,
  CONSULTOR_DE_TESTE,
  FAZENDA_EXEMPLO,
  NUCLEO_LIGADO,
  SESSAO_DO_CONSULTOR,
} from '../../../app/cenarioDeTeste';

const CARTEIRA_DO_CONSULTOR = { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] };

function abrirNucleo(cenario: Parameters<typeof abrirCentral>[0] = {}) {
  return abrirCentral({ ...SESSAO_DO_CONSULTOR, flags: NUCLEO_LIGADO, carteiras: CARTEIRA_DO_CONSULTOR, ...cenario });
}

describe('D-910 · D-840 · S-01 · casca do PC do núcleo atrás da flag', () => {
  it('com a flag do Núcleo desligada, a raiz continua no início e /carteira não existe', async () => {
    abrirCentral({ ...SESSAO_DO_CONSULTOR, caminho: '/carteira' });

    expect(await screen.findByRole('heading', { name: 'Página não encontrada' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).toBeNull();
  });

  it('com a flag do Núcleo ligada, a raiz leva o consultor à carteira dentro da casca', async () => {
    const { roteador } = abrirNucleo();

    expect(await screen.findByRole('heading', { level: 1, name: 'Carteira' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/carteira');
    expect(screen.getByRole('complementary', { name: 'Menu lateral' })).toBeTruthy();
  });

  it('o menu do consultor tem a Carteira com o número de clientes e não mostra Padrões', async () => {
    abrirNucleo();
    const menu = await screen.findByRole('navigation', { name: 'Navegação principal' });

    const carteira = within(menu).getByRole('link', { name: 'Carteira' });
    await waitFor(() => {
      expect(carteira.querySelector('[data-contador="clientes"]')?.textContent).toBe('1');
    });
    expect(within(menu).queryByRole('link', { name: /Padrões/ })).toBeNull();
  });

  it('D-046 · a diretoria técnica vê Padrões no menu e abre a tela dos padrões', async () => {
    abrirNucleo({ papeis: { [CONSULTOR_DE_TESTE.usuarioId]: ['diretoria_tecnica'] } });
    const menu = await screen.findByRole('navigation', { name: 'Navegação principal' });

    fireEvent.click(within(menu).getByRole('link', { name: 'Padrões e versões' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Padrões e versões' })).toBeTruthy();
  });

  it('D-046 · o consultor que chega aos padrões por link vê que não tem permissão e pode voltar à carteira', async () => {
    abrirNucleo({ caminho: '/padroes' });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Os Padrões Máxima são da diretoria técnica' }),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voltar à carteira' }).getAttribute('href')).toBe('/carteira');
  });

  it('o menu recolhe para só ícones, com o nome no link, e abre de novo', async () => {
    abrirNucleo();
    await screen.findByRole('heading', { level: 1, name: 'Carteira' });

    fireEvent.click(screen.getByRole('button', { name: 'Recolher o menu' }));

    const menu = screen.getByRole('navigation', { name: 'Navegação principal' });
    expect(within(menu).getByRole('link', { name: 'Carteira' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Máxima Agronegócios' }).tagName).toBe('IMG');
    expect(screen.queryByRole('button', { name: 'Sair' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Abrir o menu' }));

    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy();
  });

  it('WCAG 2.4.1 · o primeiro link da página é "Pular para o conteúdo" e leva ao conteúdo principal', async () => {
    abrirNucleo();
    await screen.findByRole('heading', { level: 1, name: 'Carteira' });

    const links = screen.getAllByRole('link');
    expect(links[0]?.textContent).toBe('Pular para o conteúdo');
    expect(links[0]?.getAttribute('href')).toBe('#conteudo');
    expect(screen.getByRole('main').id).toBe('conteudo');
  });

  it('DESIGN.md §3 · o título da página usa Newsreader (font-display)', async () => {
    abrirNucleo();

    const titulo = await screen.findByRole('heading', { level: 1, name: 'Carteira' });

    expect(titulo.className).toContain('font-display');
  });
});
