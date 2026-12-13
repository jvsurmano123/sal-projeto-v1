import assert from 'node:assert/strict';
import { comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarPedidosLgpd } from './pedidosLgpdSupabase.ts';

const PEDIDO = '0b000000-0000-4000-8000-0000000000e3';
const FAZENDA = '0b000000-0000-4000-8000-0000000000f3';
const TITULAR = '0b000000-0000-4000-8000-0000000000a3';
const DIRETORIA = '0b000000-0000-4000-8000-0000000000d3';
const PRAZO = '2026-12-27T12:00:00.000Z';
const RESUMO_DO_BANCO = 'Atendido pela diretoria da Máxima, porque o titular era o único admin da fazenda.';

function ambiente(url: string) {
  return { urlDoSupabase: url, chaveAnonima: 'anonima-de-teste', chaveDeServico: 'chave-de-servico-de-teste' };
}

function cenario(atendente: unknown) {
  let anonimizacoes = 0;
  let reescritas = 0;
  let situacao = 'aberto';
  let bancoAnonimizado: string | null = null;
  const rotas = {
    pedido_lgpd: () =>
      Response.json([
        {
          tipo: 'exclusao',
          situacao,
          titular_id: TITULAR,
          prazo_em: PRAZO,
          fazenda_id: FAZENDA,
          banco_anonimizado_em: bancoAnonimizado,
          resumo: situacao === 'atendido' ? RESUMO_DO_BANCO : null,
        },
      ]),
    usuario: () => Response.json([{ tipo: 'fazenda' }]),
    vinculo_fazenda: () => Response.json([{ id: 'v1' }]),
    'rpc/atendente_do_pedido_lgpd': () => Response.json(atendente),
    'rpc/anonimizar_titular_na_sessao': () => {
      anonimizacoes += 1;
      bancoAnonimizado = 'agora';
      return Response.json(null);
    },
    'rpc/concluir_pedido_lgpd_na_sessao': () => {
      situacao = 'atendido';
      return Response.json(null);
    },
  };
  const conta = {
    reescrever: () => {
      reescritas += 1;
      return Promise.resolve(true);
    },
  };
  return { rotas, conta, anonimizacoes: () => anonimizacoes, reescritas: () => reescritas, situacao: () => situacao };
}

Deno.test('E16.1.1 · o adaptador segue o banco sobre quem atende o pedido LGPD', async (t) => {
  await t.step('a diretoria, quando o titular é o único admin, atende e devolve o resumo gravado', async () => {
    const c = cenario('diretoria');
    await comPostgrestFalso(c.rotas, async (url, pedidos) => {
      const resultado = await criarPedidosLgpd(ambiente(url), c.conta).atender(PEDIDO, DIRETORIA, 'aal2');
      assert.ok(resultado.ok);
      assert.equal(resultado.valor.resumo, RESUMO_DO_BANCO);
      assert.equal(c.situacao(), 'atendido');
      const consulta = pedidos.find(({ caminho }) => caminho === 'rpc/atendente_do_pedido_lgpd');
      assert.deepEqual(consulta?.corpo, { p_pedido_id: PEDIDO, p_atendente_id: DIRETORIA, p_nivel_da_sessao: 'aal2' });
      const etapas = pedidos.filter(({ caminho }) => caminho.endsWith('_na_sessao')).map(({ corpo }) => corpo);
      assert.deepEqual(etapas, [
        { p_pedido_id: PEDIDO, p_atendente_id: DIRETORIA, p_nivel_da_sessao: 'aal2' },
        { p_pedido_id: PEDIDO, p_atendente_id: DIRETORIA, p_nivel_da_sessao: 'aal2' },
      ]);
    });
  });

  await t.step('com outro admin ativo, o banco recusa a diretoria e nada é anonimizado', async () => {
    const c = cenario(null);
    await comPostgrestFalso(c.rotas, async (url) => {
      const resultado = await criarPedidosLgpd(ambiente(url), c.conta).atender(PEDIDO, DIRETORIA, 'aal2');
      if (resultado.ok) throw new Error('deveria recusar');
      assert.equal(resultado.erro.codigo, 'acao_fora_do_perfil');
      assert.equal(c.anonimizacoes(), 0);
      assert.equal(c.reescritas(), 0);
      assert.equal(c.situacao(), 'aberto');
    });
  });

  await t.step('sem segundo fator, a diretoria é recusada e nada é anonimizado', async () => {
    const c = cenario('segundo_fator_pendente');
    await comPostgrestFalso(c.rotas, async (url) => {
      const resultado = await criarPedidosLgpd(ambiente(url), c.conta).atender(PEDIDO, DIRETORIA, 'aal2');
      if (resultado.ok) throw new Error('deveria recusar');
      assert.equal(resultado.erro.codigo, 'segundo_fator_pendente');
      assert.equal(c.anonimizacoes(), 0);
      assert.equal(c.reescritas(), 0);
    });
  });
});
