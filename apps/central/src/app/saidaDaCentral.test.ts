import { sucesso } from '@central/dominio';
import { criarAutenticadorEmMemoria } from '@central/aplicacao/testes';
import { describe, expect, it, vi } from 'vitest';
import type { AvisoNoAparelho } from '../funcionalidades/acesso/portas.ts';
import { sairEsquecendoOAparelho } from './saidaDaCentral.ts';

function avisoNoAparelho(esquecerAoSair: AvisoNoAparelho['esquecerAoSair']): AvisoNoAparelho {
  return {
    ler: () => Promise.resolve('ligado'),
    ligar: () => Promise.resolve(sucesso('ligado')),
    desligar: () => Promise.resolve(sucesso('desligado')),
    esquecerAoSair,
    retomarPendencias: () => Promise.resolve(),
  };
}

function autenticadorComSessao() {
  return criarAutenticadorEmMemoria({
    contas: [],
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: 'u1' } },
  });
}

describe('D5 · D-956 · sair da conta apaga a inscrição de push deste aparelho', () => {
  it('apaga a inscrição antes de encerrar a sessão', async () => {
    const autenticador = autenticadorComSessao();
    const ordem: string[] = [];
    const esquecer = vi.fn(async () => {
      ordem.push(`esquecer:${(await autenticador.lerSessao()).tipo}`);
    });

    await sairEsquecendoOAparelho(autenticador, avisoNoAparelho(esquecer))();

    expect(ordem).toEqual(['esquecer:ativa']);
    expect((await autenticador.lerSessao()).tipo).toBe('sem_sessao');
  });

  it('a falha ao apagar não impede a saída', async () => {
    const autenticador = autenticadorComSessao();

    await sairEsquecendoOAparelho(
      autenticador,
      avisoNoAparelho(() => Promise.reject(new Error('sem sinal'))),
    )();

    expect((await autenticador.lerSessao()).tipo).toBe('sem_sessao');
  });
});
