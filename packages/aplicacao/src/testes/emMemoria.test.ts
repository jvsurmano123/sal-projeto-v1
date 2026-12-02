import { describe, expect, it, vi } from 'vitest';
import { criarAutenticadorEmMemoria } from './emMemoria.ts';

describe('ADR 0010 · ENG-218 · autenticador em memória se comporta como o real', () => {
  it('sair encerra a sessão', async () => {
    const autenticador = criarAutenticadorEmMemoria({
      contas: [],
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: 'usuario-1' } },
    });

    await autenticador.sair();

    expect(await autenticador.lerSessao()).toEqual({ tipo: 'sem_sessao' });
  });

  it('avisa quem observa quando a sessão expira, e para de avisar depois de cancelar', () => {
    const autenticador = criarAutenticadorEmMemoria({ contas: [] });
    const aoTerminar = vi.fn();
    const cancelar = autenticador.observarFimDaSessao(aoTerminar);

    autenticador.expirarSessao();
    cancelar();
    autenticador.expirarSessao();

    expect(aoTerminar).toHaveBeenCalledTimes(1);
  });
});
