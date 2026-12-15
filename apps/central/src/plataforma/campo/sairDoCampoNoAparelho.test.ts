import { describe, expect, it, vi } from 'vitest';
import { sairDoCampoNoAparelho } from './composicaoDoCampo.ts';

describe('D5 · D-956 · sair pelo campo esquece o aviso do aparelho', () => {
  it('apaga a inscrição do push antes de encerrar a sessão', async () => {
    const ordem: string[] = [];
    const sessao = {
      signOut: vi.fn(() => {
        ordem.push('saiu');
        return Promise.resolve({ error: null });
      }),
    };
    const esquecer = vi.fn(() => {
      ordem.push('esqueceu');
      return Promise.resolve();
    });

    await sairDoCampoNoAparelho(sessao, esquecer)();

    expect(ordem).toEqual(['esqueceu', 'saiu']);
    expect(sessao.signOut).toHaveBeenCalledOnce();
  });

  it('a falha ao esquecer não segura a saída, e a saída cai para a local se o servidor recusar', async () => {
    const sessao = {
      signOut: vi.fn((opcoes?: { readonly scope: 'local' }) =>
        Promise.resolve({ error: opcoes === undefined ? new Error('sem sinal') : null }),
      ),
    };

    await sairDoCampoNoAparelho(sessao, () => Promise.reject(new Error('sem sinal')))();

    expect(sessao.signOut).toHaveBeenNthCalledWith(2, { scope: 'local' });
  });
});
