import { falha, sucesso } from '@central/dominio';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  abrirCentral,
  ENDERECO_DO_APP_ATUAL_DE_TESTE,
  SESSAO_DO_CONSULTOR,
  type CenarioDaCentral,
} from '../../../app/cenarioDeTeste';
import type { CasosDeUso } from '../../../app/composicao';
import { ProvedorDeCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { montarRotas } from '../../../app/rotas';
import { ProvedorDoCampo } from '../../campo/dados/ProvedorDoCampo';
import { criarCampoDeTeste } from '../../campo/testes/renderizarNoCampo';
import type { Flags } from '../../../app/flags';

const COM_CAMPO: Flags = { blocoCampo: 'ligada', nucleo: 'ligada', centralCompleta: 'ligada' };
const SEM_CONEXAO = { falhaAoLer: { codigo: 'sem_conexao' } } as const;
const PRAZO_DA_CONFERENCIA_EM_MS = 5000;
const FALHA = { name: 'Não deu para conferir o seu acesso' };

function abrir(cenario: CenarioDaCentral) {
  return abrirCentral({ ...SESSAO_DO_CONSULTOR, flags: COM_CAMPO, segundoFator: SEM_CONEXAO, ...cenario }).roteador;
}

function abrirCom(verificarAcessoACentral: CasosDeUso['verificarAcessoACentral'], caminho = '/') {
  const { casosDeUso } = abrirCentral({ caminho: '/entrar' });
  const roteador = createMemoryRouter(
    montarRotas({ flags: COM_CAMPO, enderecoDoAppAtual: ENDERECO_DO_APP_ATUAL_DE_TESTE }),
    { initialEntries: [caminho] },
  );
  render(
    <ProvedorDeCasosDeUso
      casosDeUso={{ ...casosDeUso, verificarAcessoACentral, temCampoGuardado: () => Promise.resolve(true) }}
    >
      <ProvedorDoCampo campo={criarCampoDeTeste({}).campo}>
        <RouterProvider router={roteador} />
      </ProvedorDoCampo>
    </ProvedorDeCasosDeUso>,
  );
  return roteador;
}

const guardado = () => Promise.resolve(true);
const semRespostaNunca = () => new Promise<never>(() => undefined);

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('SAA-263 · o ícone instalado abre o campo sem internet', () => {
  it('sem conferir o acesso e com o campo guardado para a pessoa, o início leva ao campo', async () => {
    const roteador = abrir({ campoGuardado: guardado });
    await vi.waitFor(() => {
      expect(roteador.state.location.pathname).toMatch(/^\/campo/);
    });
  });

  it('sem campo guardado para a pessoa, continua na tela de conferir o acesso', async () => {
    const roteador = abrir({ campoGuardado: () => Promise.resolve(false) });
    expect(await screen.findByRole('heading', FALHA)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir o campo' })).toBeNull();
    expect(roteador.state.location.pathname).toBe('/');
  });

  it('se o aparelho não consegue dizer se há campo guardado, mostra a tela de conferir o acesso', async () => {
    abrir({ campoGuardado: () => Promise.reject(new Error('armazenamento bloqueado')) });
    expect(await screen.findByRole('heading', FALHA)).toBeTruthy();
  });

  it('com o campo desligado, não oferece o campo', async () => {
    abrir({ campoGuardado: guardado, flags: { ...COM_CAMPO, blocoCampo: 'desligada' } });
    expect(await screen.findByRole('heading', FALHA)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir o campo' })).toBeNull();
  });

  it('sem sessão, o início pede para entrar mesmo com campo guardado', async () => {
    const roteador = abrir({ campoGuardado: guardado, estadoInicial: { tipo: 'sem_sessao' } });
    await vi.waitFor(() => {
      expect(roteador.state.location.pathname).toBe('/entrar');
    });
  });
});

describe('SAA-263 · sessão encerrada em outro aparelho', () => {
  const semSessao = () => Promise.resolve(sucesso({ tipo: 'sessao_expirada' } as const));

  it('sem sinal, o início abre o campo guardado', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const roteador = abrirCom(semSessao);
    await vi.waitFor(() => {
      expect(roteador.state.location.pathname).toMatch(/^\/campo/);
    });
  });

  it('com sinal, o início pede para entrar', async () => {
    const roteador = abrirCom(semSessao);
    await vi.waitFor(() => {
      expect(roteador.state.location.pathname).toBe('/entrar');
    });
  });
});

describe('SAA-263 · página interna sem internet', () => {
  it('não abre a página nem troca de endereço sozinha, e oferece abrir o campo', async () => {
    const roteador = abrir({ campoGuardado: guardado, caminho: '/carteira' });
    const botao = await screen.findByRole('button', { name: 'Abrir o campo' });
    expect(roteador.state.location.pathname).toBe('/carteira');
    fireEvent.click(botao);
    await vi.waitFor(() => {
      expect(roteador.state.location.pathname).toMatch(/^\/campo/);
    });
  });

  it('servidor com erro também oferece o campo', async () => {
    abrirCom(() => Promise.resolve(falha({ codigo: 'falha_no_servidor' })));
    expect(await screen.findByRole('button', { name: 'Abrir o campo' })).toBeTruthy();
  });
});

describe('SAA-263 · rede ligada que não responde', () => {
  it('o início espera o prazo e então leva ao campo', async () => {
    vi.useFakeTimers();
    const roteador = abrirCom(semRespostaNunca);
    await act(() => vi.advanceTimersByTimeAsync(PRAZO_DA_CONFERENCIA_EM_MS - 1));
    expect(roteador.state.location.pathname).toBe('/');
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(roteador.state.location.pathname).toMatch(/^\/campo/);
  });

  it('com o aparelho sem sinal, não espera o prazo', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const roteador = abrirCom(semRespostaNunca);
    await vi.waitFor(() => {
      expect(roteador.state.location.pathname).toMatch(/^\/campo/);
    });
  });

  it('a conferência que responde no prazo segue o caminho normal', async () => {
    const roteador = abrirCom(() => Promise.resolve(sucesso({ tipo: 'liberado', papeis: ['consultor'] })));
    await vi.waitFor(() => {
      expect(roteador.state.location.pathname).toBe('/meu-dia');
    });
  });
});
