import { CODIGO_PROVISORIO_EM_MEMORIA } from '@central/aplicacao/testes';
import { emailInternoDoUsuario } from '@central/dominio';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  abrirCentral,
  ADMIN_DA_FAZENDA_DE_TESTE,
  CONSULTOR_DE_TESTE,
  ENDERECO_DO_APP_ATUAL_DE_TESTE,
  type CenarioDaCentral,
} from '../../../app/cenarioDeTeste';
import { TEXTO_DO_PRIMEIRO_ACESSO_RECUSADO } from './TelaCrieSuaSenha';

const SENHA_NOVA = 'senha-nova-do-tonho';

const TONHO = {
  usuarioId: 'usuario-tonho',
  email: emailInternoDoUsuario('tonho.vaqueiro'),
  senha: SENHA_NOVA,
};

function abrir(cenario: CenarioDaCentral = {}) {
  return abrirCentral({ contas: [CONSULTOR_DE_TESTE, ADMIN_DA_FAZENDA_DE_TESTE, TONHO], ...cenario });
}

async function entrar(entrada: string, senha: string) {
  fireEvent.change(await screen.findByLabelText('E-mail ou usuário'), { target: { value: entrada } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: senha } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
}

async function abrirOPrimeiroAcesso(cenario: CenarioDaCentral = {}) {
  const aberto = abrir(cenario);
  await entrar('Tonho.Vaqueiro', CODIGO_PROVISORIO_EM_MEMORIA);
  await screen.findByRole('heading', { name: 'Crie sua senha' });
  return aberto;
}

function criarSenha(senha: string, repetida = senha) {
  fireEvent.change(screen.getByLabelText('Senha nova'), { target: { value: senha } });
  fireEvent.change(screen.getByLabelText('Repita a senha'), { target: { value: repetida } });
  fireEvent.click(screen.getByRole('button', { name: 'Criar a senha e entrar' }));
}

describe('D-986 · T-002 · quem não tem e-mail entra com o nome de usuário', () => {
  it('o campo é de texto, aceita usuário e entra pelo e-mail interno derivado', async () => {
    const { autenticador } = abrir();
    const campo = await screen.findByLabelText('E-mail ou usuário');
    expect(campo.getAttribute('type')).toBe('text');
    expect(campo.getAttribute('autocomplete')).toBe('username');

    await entrar(' Tonho.Vaqueiro ', SENHA_NOVA);

    expect(await screen.findByRole('heading', { name: 'Seu acesso é pelo app atual' })).toBeTruthy();
    expect(autenticador.estadoAtual()).toEqual({ tipo: 'ativa', sessao: { usuarioId: TONHO.usuarioId } });
  });

  it('usuário com formato inválido é recusado na saída do campo, sem chamar o servidor', async () => {
    const { autenticador } = abrir();
    fireEvent.change(await screen.findByLabelText('E-mail ou usuário'), { target: { value: 'to' } });
    fireEvent.blur(screen.getByLabelText('E-mail ou usuário'));
    expect(screen.getByText(/Usuário inválido/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(autenticador.estadoAtual().tipo).toBe('sem_sessao');
  });

  it('usuário com senha errada que não é um código de 6 dígitos mostra o erro e fica em entrar', async () => {
    abrir();
    await entrar('tonho.vaqueiro', 'senha-errada');
    expect((await screen.findByRole('alert')).textContent).toContain('Usuário, e-mail ou senha errados');
  });

  it('e-mail com 6 dígitos errados não vira primeiro acesso', async () => {
    abrir();
    await entrar(CONSULTOR_DE_TESTE.email, '123456');
    expect((await screen.findByRole('alert')).textContent).toContain('Usuário, e-mail ou senha errados');
  });

  it('usuário com o código provisório leva a "Crie sua senha" sem pôr o código na URL', async () => {
    const { roteador } = await abrirOPrimeiroAcesso();
    expect(roteador.state.location.pathname).toBe('/entrar/crie-sua-senha');
    expect(roteador.state.location.search).toBe('');
    expect(roteador.state.location.hash).toBe('');
    expect(screen.getByText('tonho.vaqueiro')).toBeTruthy();
    expect(screen.queryByText(CODIGO_PROVISORIO_EM_MEMORIA)).toBeNull();
  });

  it('o código sai do histórico do navegador assim que a tela abre, e Voltar não reabre a tela com ele', async () => {
    const { roteador } = await abrirOPrimeiroAcesso();
    await waitFor(() => {
      expect(roteador.state.location.state).toBeNull();
    });
    expect(screen.getByText('tonho.vaqueiro')).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'Voltar para entrar' }));
    await screen.findByLabelText('E-mail ou usuário');
    void roteador.navigate('/entrar/crie-sua-senha');
    await screen.findByLabelText('E-mail ou usuário');
    expect(screen.queryByRole('heading', { name: 'Crie sua senha' })).toBeNull();
  });
});

describe('D-986 · T-002 · Crie sua senha no primeiro acesso', () => {
  it('cria a senha com usuário e código, entra com o e-mail interno e segue como o login normal', async () => {
    const { autenticador, casosDeUso, roteador } = await abrirOPrimeiroAcesso();
    const primeiroAcesso = vi.spyOn(casosDeUso.acesso.pessoasSemEmail, 'primeiroAcesso');

    criarSenha(SENHA_NOVA);

    expect(await screen.findByRole('heading', { name: 'Seu acesso é pelo app atual' })).toBeTruthy();
    expect(primeiroAcesso).toHaveBeenCalledWith({
      usuario: 'tonho.vaqueiro',
      codigo: CODIGO_PROVISORIO_EM_MEMORIA,
      novaSenha: SENHA_NOVA,
    });
    expect(autenticador.estadoAtual()).toEqual({ tipo: 'ativa', sessao: { usuarioId: TONHO.usuarioId } });
    expect(screen.getByRole('link', { name: 'Abrir o app atual' }).getAttribute('href')).toBe(
      ENDERECO_DO_APP_ATUAL_DE_TESTE,
    );
    await waitFor(() => {
      expect(roteador.state.location.pathname).toBe('/');
    });
  });

  it('senha curta ou repetida diferente não chama o servidor', async () => {
    const { casosDeUso } = await abrirOPrimeiroAcesso();
    const primeiroAcesso = vi.spyOn(casosDeUso.acesso.pessoasSemEmail, 'primeiroAcesso');
    criarSenha('curta');
    expect(screen.getByText(/A senha precisa de pelo menos/)).toBeTruthy();
    criarSenha(SENHA_NOVA, 'outra-senha-qualquer');
    expect(screen.getByText('As duas senhas não são iguais. Digite de novo.')).toBeTruthy();
    expect(primeiroAcesso).not.toHaveBeenCalled();
  });

  it('a recusa do servidor mostra a mensagem genérica e não entra', async () => {
    const { autenticador, casosDeUso } = await abrirOPrimeiroAcesso();
    vi.spyOn(casosDeUso.acesso.pessoasSemEmail, 'primeiroAcesso').mockResolvedValue({
      ok: false,
      erro: { codigo: 'primeiro_acesso_recusado' },
    });
    criarSenha(SENHA_NOVA);
    expect((await screen.findByRole('alert')).textContent).toContain(TEXTO_DO_PRIMEIRO_ACESSO_RECUSADO);
    expect(TEXTO_DO_PRIMEIRO_ACESSO_RECUSADO).toBe(
      'Usuário ou código não confere, ou é preciso esperar alguns minutos. Confira com o dono da fazenda.',
    );
    expect(autenticador.estadoAtual().tipo).toBe('sem_sessao');
  });

  it('aberta direto pela URL, sem usuário e código, volta para entrar', async () => {
    const { roteador } = abrir({ caminho: '/entrar/crie-sua-senha' });
    expect(await screen.findByRole('heading', { name: 'Entrar na Central' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/entrar');
  });
});

describe('D-986 · T-002 · esqueci a senha orienta quem entra por usuário', () => {
  it('quem não tem e-mail é orientado a pedir ao dono uma nova senha provisória', async () => {
    abrir({ caminho: '/entrar/esqueci-a-senha' });
    expect(
      await screen.findByText(
        /Entra com nome de usuário, sem e-mail\? Peça ao dono da fazenda uma nova senha provisória/,
      ),
    ).toBeTruthy();
  });
});
