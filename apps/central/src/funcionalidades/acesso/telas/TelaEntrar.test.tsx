import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  abrirCentral,
  ADMIN_DA_FAZENDA_DE_TESTE,
  CONSULTOR_DE_TESTE,
  ENDERECO_DO_APP_ATUAL_DE_TESTE,
} from '../../../app/cenarioDeTeste';

async function preencherEEntrar(email: string, senha: string) {
  fireEvent.change(await screen.findByLabelText('E-mail ou usuário'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: senha } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
}

describe('D-832 · D-924 · T-002 · entrar com o e-mail e a senha da Central', () => {
  it('sem sessão, qualquer página leva à tela de entrar, que pede e-mail ou usuário e senha (sem celular, D-314 · D-927)', async () => {
    abrirCentral();

    expect(await screen.findByRole('heading', { name: 'Entrar na Central' })).toBeTruthy();
    expect(screen.getByLabelText('E-mail ou usuário')).toBeTruthy();
    expect(screen.getByLabelText('Senha')).toBeTruthy();
    expect(screen.queryByLabelText(/celular/i)).toBeNull();
  });

  it('o consultor entra com o e-mail e a senha que já usa e chega ao início', async () => {
    const { autenticador } = abrirCentral();

    await preencherEEntrar(CONSULTOR_DE_TESTE.email, CONSULTOR_DE_TESTE.senha);

    expect(await screen.findByRole('heading', { name: 'Central Máxima' })).toBeTruthy();
    expect(autenticador.estadoAtual().tipo).toBe('ativa');
  });

  it('senha errada mostra o erro com o que fazer e continua na tela de entrar', async () => {
    abrirCentral();

    await preencherEEntrar(CONSULTOR_DE_TESTE.email, 'senha-errada');

    expect((await screen.findByRole('alert')).textContent).toContain('Usuário, e-mail ou senha errados');
    expect(screen.getByRole('alert').textContent).toContain('A senha do app atual não vale na Central.');
    expect(screen.getByRole('alert').textContent).toContain('use o link do convite ou o código provisório');
    expect(screen.getByRole('heading', { name: 'Entrar na Central' })).toBeTruthy();
  });

  it('sem internet, o aviso é neutro (offline não é erro) e diz o que fazer', async () => {
    abrirCentral({ falhaAoEntrar: { codigo: 'sem_conexao' } });

    await preencherEEntrar(CONSULTOR_DE_TESTE.email, CONSULTOR_DE_TESTE.senha);

    expect((await screen.findByRole('alert')).textContent).toContain('Sem sinal para entrar');
  });

  it('DESIGN.md §12 · valida na saída do campo e não envia com e-mail incompleto ou senha vazia', async () => {
    const { autenticador } = abrirCentral();
    await screen.findByLabelText('E-mail ou usuário');

    fireEvent.change(screen.getByLabelText('E-mail ou usuário'), { target: { value: 'consultor@' } });
    fireEvent.blur(screen.getByLabelText('E-mail ou usuário'));
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByText(/E-mail incompleto/)).toBeTruthy();
    expect(screen.getByText('Informe a senha.')).toBeTruthy();
    expect(screen.getByLabelText('E-mail ou usuário').getAttribute('aria-describedby')).toBeTruthy();
    expect(autenticador.estadoAtual().tipo).toBe('sem_sessao');
  });

  it('Mostrar deixa ver a senha digitada', async () => {
    abrirCentral();
    const senha = await screen.findByLabelText('Senha');

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar' }));

    expect(senha.getAttribute('type')).toBe('text');
    expect(screen.getByRole('button', { name: 'Esconder' }).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('D-910 · T-009 · quem não é da equipe Máxima continua no app atual', () => {
  it('entrou sem papel na equipe Máxima: vê "Seu acesso é pelo app atual" com o link do app', async () => {
    abrirCentral();

    await preencherEEntrar(ADMIN_DA_FAZENDA_DE_TESTE.email, ADMIN_DA_FAZENDA_DE_TESTE.senha);

    expect(await screen.findByRole('heading', { name: 'Seu acesso é pelo app atual' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Abrir o app atual' }).getAttribute('href')).toBe(
      ENDERECO_DO_APP_ATUAL_DE_TESTE,
    );
  });

  it('com sessão aberta e sem papel, qualquer página da Central mostra o T-009, e Sair encerra a sessão', async () => {
    const { autenticador } = abrirCentral({
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId } },
    });

    expect(await screen.findByRole('heading', { name: 'Seu acesso é pelo app atual' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));

    expect(await screen.findByRole('heading', { name: 'Entrar na Central' })).toBeTruthy();
    expect(autenticador.estadoAtual()).toEqual({ tipo: 'sem_sessao' });
  });
});

describe('T-009 · sessão expirada pede para entrar de novo e volta para a mesma página', () => {
  it('ao abrir com a sessão expirada, mostra o T-009 e, depois de entrar, volta à página pedida', async () => {
    const { roteador } = abrirCentral({
      estadoInicial: { tipo: 'expirada' },
      caminho: '/fazendas/serra-dourada?aba=pan',
    });

    expect(await screen.findByRole('heading', { name: 'Precisamos confirmar que é você' })).toBeTruthy();
    await preencherEEntrar(CONSULTOR_DE_TESTE.email, CONSULTOR_DE_TESTE.senha);

    await waitFor(() => {
      expect(`${roteador.state.location.pathname}${roteador.state.location.search}`).toBe(
        '/fazendas/serra-dourada?aba=pan',
      );
    });
  });

  it('se a sessão expira com a página aberta, leva ao T-009 guardando a página', async () => {
    const { autenticador, roteador } = abrirCentral({
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: CONSULTOR_DE_TESTE.usuarioId } },
      caminho: '/campo',
    });
    await screen.findByRole('heading', { name: 'Página não encontrada' });

    autenticador.expirarSessao();

    expect(await screen.findByRole('heading', { name: 'Precisamos confirmar que é você' })).toBeTruthy();
    expect(roteador.state.location.search).toBe('?motivo=sessao_expirada&voltar=%2Fcampo');
  });
});

describe('ENG-059 · D-832 · sair encerra a sessão', () => {
  it('Sair no início encerra a sessão e volta para a tela de entrar', async () => {
    const { autenticador } = abrirCentral({
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: CONSULTOR_DE_TESTE.usuarioId } },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Sair' }));

    expect(await screen.findByRole('heading', { name: 'Entrar na Central' })).toBeTruthy();
    expect(autenticador.estadoAtual()).toEqual({ tipo: 'sem_sessao' });
  });
});
