import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, CONSULTOR_DE_TESTE, FAZENDA_EXEMPLO, SESSAO_DO_CONSULTOR } from './cenarioDeTeste';
import type { Flags } from './flags';

const TRES_FLAGS: Flags = { blocoCampo: 'ligada', nucleo: 'ligada', centralCompleta: 'ligada' };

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

  it('com as três flags ligadas, a raiz leva para Meu dia', async () => {
    abrirCentral({ ...SESSAO_DO_CONSULTOR, flags: TRES_FLAGS });

    expect(await screen.findByRole('heading', { level: 1, name: 'Meu dia' })).toBeTruthy();
  });

  it('com o bloco do campo desligado, o atalho do campo mostra Indisponível em vez de entrar em laço', async () => {
    abrirCentral({
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: CONSULTOR_DE_TESTE.usuarioId } },
      papeis: {},
      fazendasDaPessoa: [
        {
          fazendaId: FAZENDA_EXEMPLO.fazendaId,
          nome: FAZENDA_EXEMPLO.nome,
          clienteNome: FAZENDA_EXEMPLO.clienteNome,
          papel: 'capataz',
          permissoes: [],
        },
      ],
      flags: { blocoCampo: 'desligada', nucleo: 'ligada', centralCompleta: 'ligada' },
      caminho: `/fazenda/${FAZENDA_EXEMPLO.fazendaId}/campo`,
    });

    expect(await screen.findByText('Indisponível')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Página não encontrada' })).toBeNull();
  });

  it('com as três flags ligadas, o atalho do campo chega ao portão do campo sem laço', async () => {
    const { roteador } = abrirCentral({
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: CONSULTOR_DE_TESTE.usuarioId } },
      papeis: {},
      fazendasDaPessoa: [
        {
          fazendaId: FAZENDA_EXEMPLO.fazendaId,
          nome: FAZENDA_EXEMPLO.nome,
          clienteNome: FAZENDA_EXEMPLO.clienteNome,
          papel: 'capataz',
          permissoes: [],
        },
      ],
      flags: TRES_FLAGS,
      caminho: `/fazenda/${FAZENDA_EXEMPLO.fazendaId}/campo`,
    });

    expect(await screen.findByText('O aparelho ainda não tem os dados da fazenda')).toBeTruthy();
    expect(roteador.state.location.pathname.startsWith('/campo')).toBe(true);
    expect(screen.queryByRole('heading', { name: 'Página não encontrada' })).toBeNull();
  });
});
