import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  abrirCentral,
  CONSULTOR_DE_TESTE,
  FAZENDA_EXEMPLO,
  NUCLEO_LIGADO,
  SESSAO_DO_CONSULTOR,
  SITIO_BOA_VISTA,
} from '../../../app/cenarioDeTeste';

const CONSULTOR_B = 'usuario-consultor-b';

function abrirCarteira(cenario: Parameters<typeof abrirCentral>[0] = {}) {
  return abrirCentral({ ...SESSAO_DO_CONSULTOR, flags: NUCLEO_LIGADO, caminho: '/carteira', ...cenario });
}

describe('D-066 · D-715 · T-101 · carteira do consultor pelo vínculo', () => {
  it('o consultor A vê só a Fazenda Exemplo; a fazenda do consultor B não aparece', async () => {
    abrirCarteira({
      carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO], [CONSULTOR_B]: [SITIO_BOA_VISTA] },
    });

    const tabela = await screen.findByRole('table');
    expect(await within(tabela).findByRole('link', { name: 'Fazenda Exemplo' })).toBeTruthy();
    expect(within(tabela).queryByText('Sítio Boa Vista')).toBeNull();
    expect(within(tabela).getByText('Agropecuária Exemplo')).toBeTruthy();
    expect(within(tabela).getByText('Nova Xavantina-MT')).toBeTruthy();
    expect(screen.getByText('1 cliente · 1 fazenda')).toBeTruthy();
  });

  it('a fazenda da carteira abre a página da fazenda', async () => {
    const { roteador } = abrirCarteira({ carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] } });

    fireEvent.click(await screen.findByRole('link', { name: 'Fazenda Exemplo' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Agropecuária Exemplo' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/fazendas/fazenda-exemplo/pastos');
  });

  it('DESIGN.md §13 · carregando, a tabela mostra o esqueleto com a forma das linhas', async () => {
    abrirCarteira({ leitorDaCarteira: { lerFazendasComVinculo: () => new Promise(() => undefined) } });

    const tabela = await screen.findByRole('table');
    expect(tabela.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    expect(within(tabela).queryByRole('link')).toBeNull();
  });

  it('DESIGN.md §13 · consultor sem atribuição vê a carteira vazia com a ação de atualizar', async () => {
    abrirCarteira({ carteiras: {} });

    expect(await screen.findByRole('heading', { level: 2, name: 'Sua carteira está vazia' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Atualizar a carteira' })).toBeTruthy();
  });

  it('DESIGN.md §2.1 · sem sinal, o aviso é neutro e Tentar de novo lê a carteira outra vez', async () => {
    let leituras = 0;
    abrirCarteira({
      leitorDaCarteira: {
        lerFazendasComVinculo: () => {
          leituras += 1;
          return Promise.resolve(
            leituras === 1
              ? { ok: false, erro: { codigo: 'sem_conexao' } }
              : { ok: true, valor: [{ ...FAZENDA_EXEMPLO, municipio: undefined, uf: undefined, ativa: true }] },
          );
        },
      },
    });

    expect((await screen.findByRole('alert')).textContent).toContain('Sem sinal');

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Fazenda Exemplo' })).toBeTruthy();
    });
  });

  it('servidor fora do ar mostra o erro com o caminho de saída', async () => {
    abrirCarteira({ falhaAoLerCarteira: { codigo: 'falha_no_servidor' } });

    expect((await screen.findByRole('alert')).textContent).toContain('O servidor não respondeu');
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });
});
