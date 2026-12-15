import assert from 'node:assert/strict';
import { z } from 'zod';
import { comPostgrestFalso } from '../testes/postgrestFalso.ts';
import type { ContaDoAuthAdmin } from '../pedidosLgpd.ts';
import { corpoDaAnonimizacao, criarPedidosLgpd } from './pedidosLgpdSupabase.ts';

const PEDIDO = '0b000000-0000-4000-8000-0000000000e1';
const FAZENDA = '0b000000-0000-4000-8000-0000000000f1';
const TITULAR = '0b000000-0000-4000-8000-0000000000a1';
const ATENDENTE = '0b000000-0000-4000-8000-0000000000a2';
const PEDIDO_EM = '2026-12-09T12:00:00.000Z';
const PRAZO = '2026-12-24T12:00:00.000Z';

function ambiente(url: string) {
  return { urlDoSupabase: url, chaveAnonima: 'anonima-de-teste', chaveDeServico: 'chave-de-servico-de-teste' };
}

function conta(reescrever: (chamadas: number) => boolean): ContaDoAuthAdmin & { readonly chamadas: () => number } {
  let chamadas = 0;
  return {
    reescrever: () => {
      chamadas += 1;
      return Promise.resolve(reescrever(chamadas));
    },
    chamadas: () => chamadas,
  };
}

function rotas(
  situacao: () => string,
  bancoAnonimizado: () => string | null,
  cadastro: () => boolean | null = () => null,
) {
  return {
    pedido_lgpd: () =>
      Response.json([
        {
          tipo: 'exclusao',
          situacao: situacao(),
          titular_id: TITULAR,
          prazo_em: PRAZO,
          fazenda_id: FAZENDA,
          banco_anonimizado_em: bancoAnonimizado(),
          cadastro_anonimizado: cadastro(),
        },
      ]),
    usuario: () => Response.json([{ tipo: 'fazenda' }]),
    vinculo_fazenda: () => Response.json([{ id: 'v1' }]),
    'rpc/atendente_do_pedido_lgpd': () => Response.json('admin_da_fazenda'),
  };
}

Deno.test('E16 · a conta do Auth perde o dado pessoal pela API de administração', async (t) => {
  await t.step('cada chave de user_metadata vai como null (o GoTrue apaga a chave)', () => {
    const corpo = corpoDaAnonimizacao(
      { user_metadata: { full_name: 'Maria', apelido: 'Mari' }, app_metadata: {} },
      'u1',
    );
    assert.deepEqual(corpo.user_metadata, { full_name: null, apelido: null });
  });

  await t.step('app_metadata perde o que não é do sistema e mantém provider e providers', () => {
    const corpo = corpoDaAnonimizacao(
      { user_metadata: {}, app_metadata: { provider: 'email', providers: ['email'], full_name: 'Maria' } },
      'u1',
    );
    assert.deepEqual(corpo.app_metadata, { full_name: null });
  });

  await t.step('o e-mail vira o endereço inválido do titular e a conta é banida', () => {
    const corpo = corpoDaAnonimizacao({ user_metadata: {}, app_metadata: {} }, PEDIDO);
    assert.equal(corpo.email, `anonimizado+${PEDIDO}@invalido.local`);
    assert.equal(corpo.ban_duration, '876000h');
  });
});

Deno.test('E16.1 · exclusão atômica', async (t) => {
  await t.step('se o banco falhar, o Auth não é tocado e o pedido continua aberto', async () => {
    const contaFalsa = conta(() => true);
    await comPostgrestFalso(
      {
        ...rotas(
          () => 'aberto',
          () => null,
        ),
        'rpc/anonimizar_titular_na_sessao': () =>
          Response.json({ code: 'LG002', message: 'recusado' }, { status: 400 }),
      },
      async (url) => {
        const pedidos = criarPedidosLgpd(ambiente(url), contaFalsa);
        const resultado = await pedidos.atender(PEDIDO, ATENDENTE, 'aal1');
        if (resultado.ok) throw new Error('deveria falhar');
        assert.equal(resultado.erro.codigo, 'acao_fora_do_perfil');
        assert.equal(contaFalsa.chamadas(), 0);
      },
    );
  });

  await t.step('se o Auth falhar depois do banco, repetir conclui sem repetir a anonimização', async () => {
    let etapa1 = 0;
    let conclusoes = 0;
    let situacao = 'aberto';
    let bancoAnonimizado: string | null = null;
    const contaFalsa = conta((chamadas) => chamadas > 1);
    await comPostgrestFalso(
      {
        ...rotas(
          () => situacao,
          () => bancoAnonimizado,
        ),
        'rpc/anonimizar_titular_na_sessao': () => {
          etapa1 += 1;
          bancoAnonimizado = 'agora';
          return Response.json(null);
        },
        'rpc/concluir_pedido_lgpd_na_sessao': () => {
          conclusoes += 1;
          situacao = 'atendido';
          return Response.json(null);
        },
      },
      async (url) => {
        const pedidos = criarPedidosLgpd(ambiente(url), contaFalsa);
        const primeiro = await pedidos.atender(PEDIDO, ATENDENTE, 'aal1');
        assert.equal(primeiro.ok, false);
        assert.equal(etapa1, 1);
        assert.equal(situacao, 'aberto');
        assert.equal(bancoAnonimizado, 'agora');
        const segundo = await pedidos.atender(PEDIDO, ATENDENTE, 'aal1');
        assert.equal(segundo.ok, true);
        assert.equal(etapa1, 1);
        assert.equal(conclusoes, 1);
        assert.equal(contaFalsa.chamadas(), 2);
      },
    );
  });

  await t.step('só o PUT da API de admin existe e o atendimento conclui', async () => {
    let situacao = 'aberto';
    let bancoAnonimizado: string | null = null;
    const contaDoAuth = `/auth/v1/admin/users/${TITULAR}`;
    await comPostgrestFalso(
      {
        ...rotas(
          () => situacao,
          () => bancoAnonimizado,
        ),
        'rpc/anonimizar_titular_na_sessao': () => {
          bancoAnonimizado = 'agora';
          return Response.json(null);
        },
        'rpc/concluir_pedido_lgpd_na_sessao': () => {
          situacao = 'atendido';
          return Response.json(null);
        },
        [contaDoAuth]: () => Response.json({ user_metadata: {}, app_metadata: {} }),
      },
      async (url) => {
        const pedidos = criarPedidosLgpd(ambiente(url));
        const resultado = await pedidos.atender(PEDIDO, ATENDENTE, 'aal1');
        assert.equal(resultado.ok, true);
        assert.equal(situacao, 'atendido');
        assert.equal(bancoAnonimizado, 'agora');
      },
    );
  });

  await t.step('o prazo de 15 dias vem do banco e a Edge devolve o que ele gravou', async () => {
    const corpoDoPedido = z.object({ prazo_em: z.string().optional() });
    assert.equal((Date.parse(PRAZO) - Date.parse(PEDIDO_EM)) / 86_400_000, 15);
    await comPostgrestFalso(
      {
        usuario: () => Response.json([{ tipo: 'fazenda' }]),
        vinculo_fazenda: () => Response.json([{ id: 'v1' }]),
        pedido_lgpd: () => Response.json({ id: PEDIDO, prazo_em: PRAZO }),
      },
      async (url, pedidosRecebidos) => {
        const pedidos = criarPedidosLgpd(
          ambiente(url),
          conta(() => true),
        );
        const registrado = await pedidos.registrar({ acao: 'registrar', fazendaId: FAZENDA, tipo: 'copia' }, TITULAR);
        assert.ok(registrado.ok);
        const enviado = pedidosRecebidos.find(({ caminho }) => caminho === 'pedido_lgpd');
        assert.equal(enviado?.caminho, 'pedido_lgpd');
        const lido = corpoDoPedido.parse(enviado.corpo);
        assert.equal(lido.prazo_em, undefined);
        assert.equal(registrado.valor.prazoEm, PRAZO);
      },
    );
  });
});

Deno.test('E16.4 · D-1044 · com vínculo ativo em outra fazenda, o Auth não é tocado', async () => {
  let situacao = 'aberto';
  let bancoAnonimizado: string | null = null;
  let cadastro: boolean | null = null;
  const contaFalsa = conta(() => true);
  await comPostgrestFalso(
    {
      ...rotas(
        () => situacao,
        () => bancoAnonimizado,
        () => cadastro,
      ),
      'rpc/anonimizar_titular_na_sessao': () => {
        bancoAnonimizado = 'agora';
        cadastro = false;
        return Response.json(null);
      },
      'rpc/concluir_pedido_lgpd_na_sessao': () => {
        situacao = 'atendido';
        return Response.json(null);
      },
    },
    async (url) => {
      const resultado = await criarPedidosLgpd(ambiente(url), contaFalsa).atender(PEDIDO, ATENDENTE, 'aal1');
      assert.equal(resultado.ok, true);
      assert.equal(situacao, 'atendido');
      assert.equal(contaFalsa.chamadas(), 0);
    },
  );
});
