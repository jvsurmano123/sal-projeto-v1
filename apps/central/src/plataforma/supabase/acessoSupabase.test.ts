import { describe, expect, it } from 'vitest';
import { trocarSenhaComCodigo } from './acessoSupabase.ts';

type OpcoesDaAutenticacaoFalsa = {
  readonly erroNaTrocaDeCodigo?: unknown;
  readonly semSessao?: boolean;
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
      return Promise.resolve({ data: { session: opcoes.semSessao === true ? null : { usuarioId: 'usuario-1' } } });
    },
    updateUser: (credenciais: { readonly password: string }) => {
      chamadas.push(`senha:${credenciais.password}`);
      return Promise.resolve({ error: opcoes.erroNaSenha ?? null });
    },
  };
}

describe('T-002 · link de recuperação com PKCE troca o código antes de gravar a senha', () => {
  it('troca o código de uso único, confere a sessão e troca a senha', async () => {
    const autenticacao = autenticacaoFalsa();

    const resultado = await trocarSenhaComCodigo(autenticacao, 'senha-nova-123', 'codigo-do-link');

    expect(resultado.ok).toBe(true);
    expect(autenticacao.chamadas).toEqual(['codigo:codigo-do-link', 'sessao', 'senha:senha-nova-123']);
  });

  it('código recusado não grava senha e vira falha de conexão', async () => {
    const autenticacao = autenticacaoFalsa({ erroNaTrocaDeCodigo: new Error('código vencido') });

    const resultado = await trocarSenhaComCodigo(autenticacao, 'senha-nova-123', 'codigo-do-link');

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'falha_no_servidor' } });
    expect(autenticacao.chamadas).toEqual(['codigo:codigo-do-link']);
  });

  it('sem código e sem sessão, pede outro link', async () => {
    const autenticacao = autenticacaoFalsa({ semSessao: true });

    const resultado = await trocarSenhaComCodigo(autenticacao, 'senha-nova-123', undefined);

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'sem_sessao' } });
    expect(autenticacao.chamadas).toEqual(['sessao']);
  });

  it('senha recusada pelo Supabase não é falta de conexão', async () => {
    const autenticacao = autenticacaoFalsa({ erroNaSenha: new Error('senha fraca') });

    const resultado = await trocarSenhaComCodigo(autenticacao, 'senha-nova-123', undefined);

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'senha_recusada' } });
  });
});
