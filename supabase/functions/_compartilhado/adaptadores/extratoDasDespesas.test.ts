import assert from 'node:assert/strict';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { instanteDeTeste } from '@central/dominio/testes';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type RespostasDoPostgrest } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { ligarDespesasDoServidor } from './servidorDasDespesas.ts';

const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000e0a1';
const GESTOR = '0190f3a2-7c4e-7a10-9b1d-0000000000c9';
const DESPESA = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const CLIENTE = '0190f3a2-7c4e-7a10-9b1d-0000000000b1';
const DOCUMENTO = '0190f3a2-7c4e-7a10-9b1d-0000000000f1';
const CAMINHO = `extrato/${CLIENTE}/2027-01-${DOCUMENTO}.pdf`;
const ANTERIOR = `extrato/${CLIENTE}/2027-01-anterior.pdf`;

const semErro = () => Response.json(null);
const vazio = () => Response.json([]);

function rotasDaAprovacao(documentoDoMes: unknown[]): RespostasDoPostgrest {
  return {
    'rpc/decidir_despesa': semErro,
    'rpc/clientes_do_extrato_da_despesa': () => Response.json([{ cliente_id: CLIENTE, competencia: '2027-01-01' }]),
    'rpc/ler_extrato_para_o_documento': () =>
      Response.json([{ dia: '2027-01-05', visita_id: null, categoria: 'pedagio', valor: 12.5, foto_ref: null }]),
    despesa_documento: (pedido) => (pedido.corpo === undefined ? Response.json(documentoDoMes) : semErro()),
    cliente: () => Response.json([{ nome: 'Agropecuária Aurora' }]),
    [`/storage/v1/object/despesa-documentos/${CAMINHO}`]: () => Response.json({ Key: CAMINHO, Id: 'objeto' }),
    [`/storage/v1/object/sign/despesa-documentos/${ANTERIOR}`]: () =>
      Response.json({ signedURL: `/object/sign/despesa-documentos/${ANTERIOR}?token=t` }),
    'rpc/avisar_extrato_disponivel': semErro,
  };
}

async function decidir(rotas: RespostasDoPostgrest, decisao: 'aprovada' | 'recusada') {
  let resultado: unknown;
  let caminhos: ReadonlyArray<string> = [];
  await comPostgrestFalso(rotas, async (url, pedidos) => {
    const servidor = ligarDespesasDoServidor({
      cliente: criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO }),
      relogio: criarRelogioEmMemoria(instanteDeTeste('2027-01-10T12:00:00-04:00')),
      ids: { gerar: () => DOCUMENTO },
    });
    resultado = await servidor.decidir({
      usuarioId: GESTOR,
      chave: CHAVE,
      despesaId: DESPESA,
      decisao,
      motivo: decisao === 'recusada' ? 'Falta o recibo' : null,
    });
    caminhos = pedidos.map(({ caminho }) => caminho);
  });
  return { resultado, caminhos };
}

Deno.test('D-980 · a aprovação do gestor gera o extrato do cliente e avisa o dono (D4)', async (t) => {
  await t.step('primeiro extrato do mês: sobe o PDF, registra e avisa uma vez', async () => {
    const { resultado, caminhos } = await decidir(rotasDaAprovacao([]), 'aprovada');
    assert.deepEqual(resultado, { ok: true, valor: { id: DESPESA } });
    assert.ok(caminhos.includes(`/storage/v1/object/despesa-documentos/${CAMINHO}`));
    assert.equal(caminhos.filter((caminho) => caminho === 'rpc/avisar_extrato_disponivel').length, 1);
  });

  await t.step('o mês já tinha extrato: gera a versão nova sem avisar de novo', async () => {
    const { caminhos } = await decidir(rotasDaAprovacao([{ id: 'anterior', caminho: ANTERIOR }]), 'aprovada');
    assert.ok(caminhos.includes(`/storage/v1/object/despesa-documentos/${CAMINHO}`));
    assert.equal(caminhos.includes('rpc/avisar_extrato_disponivel'), false);
  });

  await t.step('sem parte repassada aprovada, nada é gerado', async () => {
    const rotas = { ...rotasDaAprovacao([]), 'rpc/clientes_do_extrato_da_despesa': vazio };
    const { resultado, caminhos } = await decidir(rotas, 'aprovada');
    assert.deepEqual(resultado, { ok: true, valor: { id: DESPESA } });
    assert.deepEqual(caminhos, ['rpc/decidir_despesa', 'rpc/clientes_do_extrato_da_despesa']);
  });

  await t.step('a recusa não mexe no extrato', async () => {
    const { caminhos } = await decidir(rotasDaAprovacao([]), 'recusada');
    assert.deepEqual(caminhos, ['rpc/decidir_despesa']);
  });

  await t.step('falha ao gerar o extrato não desfaz a decisão já gravada', async () => {
    const rotas = {
      ...rotasDaAprovacao([]),
      'rpc/ler_extrato_para_o_documento': () => Response.json({ message: 'caiu' }, { status: 500 }),
    };
    const { resultado, caminhos } = await decidir(rotas, 'aprovada');
    assert.deepEqual(resultado, { ok: true, valor: { id: DESPESA } });
    assert.equal(caminhos.includes('rpc/avisar_extrato_disponivel'), false);
  });
});
