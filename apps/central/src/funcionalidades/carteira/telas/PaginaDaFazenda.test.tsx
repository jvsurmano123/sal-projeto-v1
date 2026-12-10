import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  abrirCentral,
  CONSULTOR_DE_TESTE,
  FAZENDA_AURORA,
  FAZENDA_EXEMPLO,
  NUCLEO_LIGADO,
  SESSAO_DO_CONSULTOR,
  SITIO_BOA_VISTA,
} from '../../../app/cenarioDeTeste';

function abrirFazenda(caminho: string, cenario: Parameters<typeof abrirCentral>[0] = {}) {
  return abrirCentral({
    ...SESSAO_DO_CONSULTOR,
    flags: NUCLEO_LIGADO,
    caminho,
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO, FAZENDA_AURORA, SITIO_BOA_VISTA] },
    ...cenario,
  });
}

describe('D-841 · página da fazenda com seletor e abas do núcleo', () => {
  it('mostra a trilha, o cliente, o seletor da fazenda e as 9 abas, abrindo na Visão', async () => {
    abrirFazenda('/fazendas/fazenda-exemplo');

    expect(await screen.findByRole('heading', { level: 1, name: 'Agropecuária Exemplo' })).toBeTruthy();
    const trilha = screen.getByRole('navigation', { name: 'Trilha' });
    expect(within(trilha).getByRole('link', { name: 'Carteira' }).getAttribute('href')).toBe('/carteira');
    expect(screen.getByRole('button', { name: 'Fazenda: Fazenda Exemplo. Trocar de fazenda' })).toBeTruthy();
    const abas = within(screen.getByRole('tablist', { name: 'Abas da fazenda' })).getAllByRole('tab');
    expect(abas.map((aba) => aba.textContent)).toEqual([
      'Visão',
      'Rebanho',
      'Nutrição',
      'Pastagem',
      'Planos',
      'Estoque',
      'Rotina',
      'Documentos',
      'Cadastro',
    ]);
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Visão');
    expect(await screen.findByRole('heading', { level: 2, name: 'Visão · PBC' })).toBeTruthy();
    const menu = screen.getByRole('navigation', { name: 'Navegação principal' });
    expect(within(menu).getByRole('link', { name: 'Carteira' }).getAttribute('aria-current')).toBe('page');
  });

  it('as setas do teclado trocam de aba e o endereço acompanha, na primeira tela da aba', async () => {
    const { roteador } = abrirFazenda('/fazendas/fazenda-exemplo/pastos');

    fireEvent.keyDown(await screen.findByRole('tab', { name: 'Pastagem' }), { key: 'ArrowRight' });

    await waitFor(() => {
      expect(roteador.state.location.pathname).toBe('/fazendas/fazenda-exemplo/plano-tatico');
    });
    expect(
      within(screen.getByRole('tablist', { name: 'Abas da fazenda' })).getByRole('tab', { selected: true }).textContent,
    ).toBe('Planos');
  });

  it('a navegação da aba leva às telas do grupo e marca a atual', async () => {
    abrirFazenda('/fazendas/fazenda-exemplo/pastos');

    const telas = await screen.findByRole('navigation', { name: 'Telas de Pastagem' });
    expect(within(telas).getByRole('link', { current: 'page' }).textContent).toBe('Pastos');
    fireEvent.click(within(telas).getByRole('link', { name: 'Lotação' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Carga suporte' })).toBeTruthy();
  });

  it('o seletor lista só as fazendas do mesmo cliente e troca de fazenda mantendo a aba', async () => {
    const { roteador } = abrirFazenda('/fazendas/fazenda-exemplo/pan');

    fireEvent.click(await screen.findByRole('button', { name: /Trocar de fazenda/ }));
    const lista = screen.getByRole('list', { name: 'Fazendas do cliente' });
    expect(
      within(lista)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Fazenda AuroraÁgua Boa-MT', 'Fazenda ExemploNova Xavantina-MT']);
    expect(within(lista).getByRole('link', { current: 'page' }).textContent).toContain('Fazenda Exemplo');

    fireEvent.click(within(lista).getByRole('link', { name: /Fazenda Aurora/ }));

    await waitFor(() => {
      expect(roteador.state.location.pathname).toBe('/fazendas/fazenda-aurora/pan');
    });
    expect(await screen.findByRole('button', { name: 'Fazenda: Fazenda Aurora. Trocar de fazenda' })).toBeTruthy();
  });

  it('Esc fecha o seletor e devolve o foco ao botão', async () => {
    abrirFazenda('/fazendas/fazenda-exemplo');
    const gatilho = await screen.findByRole('button', { name: /Trocar de fazenda/ });

    fireEvent.click(gatilho);
    fireEvent.keyDown(screen.getByRole('list', { name: 'Fazendas do cliente' }), { key: 'Escape' });

    expect(gatilho.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(gatilho);
  });

  it('D-066 · link direto para fazenda sem vínculo explica e oferece voltar à carteira', async () => {
    abrirFazenda('/fazendas/fazenda-de-outro-consultor/lotacao');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Esta fazenda não está na sua carteira' }),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voltar à carteira' }).getAttribute('href')).toBe('/carteira');
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('DESIGN.md §13 · enquanto abre, avisa que está abrindo a fazenda', async () => {
    abrirFazenda('/fazendas/fazenda-exemplo', {
      leitorDaCarteira: {
        lerFazendasComVinculo: () => new Promise(() => undefined),
        lerResumoDaCarteira: () => new Promise(() => undefined),
      },
    });

    expect((await screen.findByText('Abrindo a fazenda…')).closest('[role="status"]')).toBeTruthy();
  });

  it('sem sinal ao abrir a fazenda, mostra o aviso com Tentar de novo', async () => {
    abrirFazenda('/fazendas/fazenda-exemplo', { falhaAoLerCarteira: { codigo: 'sem_conexao' } });

    expect((await screen.findByRole('alert')).textContent).toContain('A fazenda precisa de internet');
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });
});
