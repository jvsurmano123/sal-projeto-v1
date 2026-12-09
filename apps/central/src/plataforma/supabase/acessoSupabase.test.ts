import { describe, expect, it } from 'vitest';
import { trocarSenhaComCodigo } from './acessoSupabase.ts';

type OpcoesDaAutenticacaoFalsa = {
  readonly erroNaTrocaDeCodigo?: unknown;
  readonly erroNoTokenHash?: unknown;
  readonly sessaoInicial?: boolean;
  readonly erroNaSenha?: unknown;
};

function autenticacaoFalsa(opcoes: OpcoesDaAutenticacaoFalsa = {}) {
  const chamadas: string[] = [];
  return {
    chamadas,
    exchangeCodeForSession: (codigo: string) => {
      chamadas.push(`codigo:${codigo}`);
      return Promise.resolve({ error: opcoes.erroNaTrocaDeCodigo ?? null });
    },
    getSession: () => {
      chamadas.push('sessao');
      return Promise.resolve({ data: { session: opcoes.sessaoInicial === true ? { usuarioId: 'usuario-1' } : null } });
    },
    updateUser: (credenciais: { readonly password: string }) => {
      chamadas.push(`senha:${credenciais.password}`);
      return Promise.resolve({ error: opcoes.erroNaSenha ?? null });
    },
    verifyOtp: (parametros: { readonly type: 'recovery'; readonly token_hash: string }) => {
      chamadas.push(`token:${parametros.token_hash}`);
      return Promise.resolve({ error: opcoes.erroNoTokenHash ?? null });
    },
  };
}

describe('T-002 · link de recuperação com PKCE troca o código antes de gravar a senha', () => {
  it('aceita o token_hash do modelo de e-mail e grava a senha', async () => {
    const autenticacao = autenticacaoFalsa();

    const resultado = await trocarSenhaComCodigo(autenticacao, 'senha-nova-123', {
      codigo: undefined,
      tokenHash: 'hash-do-token',
    });

    expect(resultado.ok).toBe(true);
    expect(autenticacao.chamadas).toEqual(['token:hash-do-token', 'senha:senha-nova-123']);
  });

  it('token_hash recusado não grava senha e pede outro link', async () => {
    const autenticacao = autenticacaoFalsa({ erroNoTokenHash: new Error('token vencido') });

    const resultado = await trocarSenhaComCodigo(autenticacao, 'senha-nova-123', {
      codigo: undefined,
      tokenHash: 'hash-vencido',
    });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'sem_sessao' } });
    expect(autenticacao.chamadas).toEqual(['token:hash-vencido']);
  });

  it('mantém o caminho do code para os links que ainda o usam', async () => {
    const autenticacao = autenticacaoFalsa();

    const resultado = await trocarSenhaComCodigo(autenticacao, 'senha-nova-123', {
      codigo: 'codigo-do-link',
      tokenHash: undefined,
    });

    expect(resultado.ok).toBe(true);
    expect(autenticacao.chamadas).toEqual(['sessao', 'codigo:codigo-do-link', 'senha:senha-nova-123']);
  });

  it('com outra sessão aberta, o token_hash troca a sessão para o dono do link', async () => {
    const autenticacao = autenticacaoFalsa({ sessaoInicial: true });

    const resultado = await trocarSenhaComCodigo(autenticacao, 'senha-nova-123', {
      codigo: undefined,
      tokenHash: 'hash-do-dono',
    });

    expect(resultado.ok).toBe(true);
    expect(autenticacao.chamadas).toEqual(['token:hash-do-dono', 'senha:senha-nova-123']);
  });

  it('com sessão já aberta, o caminho do code não troca o código de novo', async () => {
    const autenticacao = autenticacaoFalsa({ sessaoInicial: true });

    const resultado = await trocarSenhaComCodigo(autenticacao, 'senha-nova-123', {
      codigo: 'codigo-do-link',
      tokenHash: undefined,
    });

    expect(resultado.ok).toBe(true);
    expect(autenticacao.chamadas).toEqual(['sessao', 'senha:senha-nova-123']);
  });

  it('sem sessão, sem código e sem token, pede outro link', async () => {
    const autenticacao = autenticacaoFalsa();

    const resultado = await trocarSenhaComCodigo(autenticacao, 'senha-nova-123', {
      codigo: undefined,
      tokenHash: undefined,
    });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'sem_sessao' } });
    expect(autenticacao.chamadas).toEqual(['sessao']);
  });

  it('código recusado não grava senha e vira falha de conexão', async () => {
    const autenticacao = autenticacaoFalsa({ erroNaTrocaDeCodigo: new Error('código vencido') });

    const resultado = await trocarSenhaComCodigo(autenticacao, 'senha-nova-123', {
      codigo: 'codigo-do-link',
      tokenHash: undefined,
    });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'falha_no_servidor' } });
    expect(autenticacao.chamadas).toEqual(['sessao', 'codigo:codigo-do-link']);
  });

  it('senha recusada pelo Supabase não é falta de conexão', async () => {
    const autenticacao = autenticacaoFalsa({ sessaoInicial: true, erroNaSenha: new Error('senha fraca') });

    const resultado = await trocarSenhaComCodigo(autenticacao, 'senha-nova-123', {
      codigo: undefined,
      tokenHash: undefined,
    });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'senha_recusada' } });
  });
});
