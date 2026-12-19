import { describe, expect, it } from 'vitest';
import {
  APP_DE_IA_EM_MEMORIA,
  criarConexoesDeAgenteEmMemoria,
  RETORNO_DO_APP_EM_MEMORIA,
} from '../../testes/conexoesDeAgenteEmMemoria.ts';
import { criarAbrirPedidoDeConexao } from './conexaoDeAgente.ts';

const AUTORIZACAO = 'autorizacao-1';

describe('D-1048 · abrir o pedido de conexão de um app de IA', () => {
  it('com sessão aal2, confirma o segundo fator antes de ler o pedido', async () => {
    const conexoes = criarConexoesDeAgenteEmMemoria({ nivel: 'aal2' });
    const aberto = await criarAbrirPedidoDeConexao(conexoes.adaptadores)(AUTORIZACAO);
    expect(aberto).toEqual({
      ok: true,
      valor: { tipo: 'perguntar', app: APP_DE_IA_EM_MEMORIA, retorno: RETORNO_DO_APP_EM_MEMORIA },
    });
    expect(conexoes.estado.confirmadas).toEqual([AUTORIZACAO]);
  });

  it('com sessão aal1 (quem não tem segundo fator), só lê o pedido', async () => {
    const conexoes = criarConexoesDeAgenteEmMemoria({ nivel: 'aal1' });
    const aberto = await criarAbrirPedidoDeConexao(conexoes.adaptadores)(AUTORIZACAO);
    expect(aberto.ok).toBe(true);
    expect(conexoes.estado.confirmadas).toEqual([]);
  });

  it('app já aprovado antes: confirma e devolve o destino, sem perguntar de novo', async () => {
    const conexoes = criarConexoesDeAgenteEmMemoria({ nivel: 'aal2', jaAprovado: true });
    const aberto = await criarAbrirPedidoDeConexao(conexoes.adaptadores)(AUTORIZACAO);
    expect(aberto).toEqual({
      ok: true,
      valor: { tipo: 'ja_aprovado', destino: `${RETORNO_DO_APP_EM_MEMORIA}?code=codigo-em-memoria` },
    });
    expect(conexoes.estado.confirmadas).toEqual([AUTORIZACAO]);
  });

  it('pedido vencido na confirmação: para ali e devolve a falha', async () => {
    const conexoes = criarConexoesDeAgenteEmMemoria({ nivel: 'aal2', vencido: true });
    expect(await criarAbrirPedidoDeConexao(conexoes.adaptadores)(AUTORIZACAO)).toEqual({
      ok: false,
      erro: { codigo: 'pedido_vencido' },
    });
  });
});
