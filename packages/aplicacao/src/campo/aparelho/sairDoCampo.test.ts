import { falha, sucesso } from '@central/dominio';
import { expect, it, vi } from 'vitest';
import { criarGuardaDoPerfilEmMemoria } from '../../testes/index.ts';
import { criarSairDoCampo } from './sessaoDoCampo.ts';

it('SAA-263 · se o banco do aparelho falha, a sessão é encerrada mesmo assim', async () => {
  const encerrar = vi.fn(() => Promise.resolve());
  const sair = criarSairDoCampo({
    guarda: { ...criarGuardaDoPerfilEmMemoria(null), esquecer: () => Promise.reject(new Error('banco fechado')) },
    servidor: {
      lerPerfil: () => Promise.resolve(falha({ codigo: 'sem_sessao' as const })),
      sair: encerrar,
      registrarAparelho: () => Promise.resolve(sucesso(null)),
    },
  });
  expect(await sair()).toEqual(sucesso(null));
  expect(encerrar).toHaveBeenCalledTimes(1);
});
