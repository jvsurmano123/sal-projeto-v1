import assert from 'node:assert/strict';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { instanteDeTeste } from '@central/dominio/testes';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type RespostasDoPostgrest } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { ligarDespesasDoServidor } from './servidorDasDespesas.ts';

const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000e0a1';
const PESSOA = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const DESPESA = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';

async function executar(rotas: RespostasDoPostgrest, acao: (servidor: ReturnType<typeof montar>) => Promise<unknown>) {
  let resultado: unknown;
  let corpos: ReadonlyArray<unknown> = [];
  await comPostgrestFalso(rotas, async (url, pedidos) => {
    const servidor = montar(url);
    resultado = await acao(servidor);
    corpos = pedidos.map(({ corpo }) => corpo);
  });
  return { resultado, corpos };
}

function montar(url: string) {
  return ligarDespesasDoServidor({
    cliente: criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO }),
    relogio: criarRelogioEmMemoria(instanteDeTeste('2027-01-10T12:00:00-04:00')),
    ids: { gerar: () => '0190f3a2-7c4e-7a10-9b1d-0000000000f1' },
  });
}

const semErro = () => Response.json(null);

Deno.test('E3 · enviar e decidir despesa pelo banco (D-636)', async (t) => {
  await t.step('enviar_despesas_do_mes recebe o mês normalizado do autor', async () => {
    const { resultado, corpos } = await executar({ 'rpc/enviar_despesas_do_mes': semErro }, (servidor) =>
      servidor.enviarMes({ usuarioId: PESSOA, chave: CHAVE, competencia: '2027-01-31' }),
    );
    assert.deepEqual(resultado, { ok: true, valor: { mes: '2027-01-01' } });
    assert.deepEqual(corpos, [{ p_chave: CHAVE, p_autor_id: PESSOA, p_mes: '2027-01-01' }]);
  });

  await t.step('mês sem despesa lançada volta como nada_para_enviar', async () => {
    const erro = () => Response.json({ code: '23514', message: 'não há despesa' }, { status: 400 });
    const { resultado } = await executar({ 'rpc/enviar_despesas_do_mes': erro }, (servidor) =>
      servidor.enviarMes({ usuarioId: PESSOA, chave: CHAVE, competencia: '2027-01-31' }),
    );
    assert.deepEqual(resultado, { ok: false, erro: { codigo: 'nada_para_enviar' } });
  });

  await t.step('D-636 · gestor de outra região cai em acao_fora_do_perfil', async () => {
    const semPermissao = () =>
      Response.json({ code: '42501', message: 'só o gestor da região aprova' }, { status: 403 });
    const { resultado } = await executar({ 'rpc/decidir_despesa': semPermissao }, (servidor) =>
      servidor.decidir({
        usuarioId: PESSOA,
        chave: CHAVE,
        despesaId: DESPESA,
        decisao: 'aprovada',
        motivo: null,
      }),
    );
    assert.deepEqual(resultado, { ok: false, erro: { codigo: 'acao_fora_do_perfil' } });
  });

  await t.step('decidir_despesa envia a decisão e o motivo do gestor', async () => {
    const { resultado, corpos } = await executar({ 'rpc/decidir_despesa': semErro }, (servidor) =>
      servidor.decidir({
        usuarioId: PESSOA,
        chave: CHAVE,
        despesaId: DESPESA,
        decisao: 'recusada',
        motivo: 'Falta o recibo',
      }),
    );
    assert.deepEqual(resultado, { ok: true, valor: { id: DESPESA } });
    assert.deepEqual(corpos, [
      {
        p_chave: CHAVE,
        p_decisor_id: PESSOA,
        p_despesa_id: DESPESA,
        p_decisao: 'recusada',
        p_motivo: 'Falta o recibo',
      },
    ]);
  });

  await t.step('despesa inexistente volta como despesa_nao_encontrada', async () => {
    const sumiu = () => Response.json({ code: '23503', message: 'não existe' }, { status: 409 });
    const { resultado } = await executar({ 'rpc/decidir_despesa': sumiu }, (servidor) =>
      servidor.decidir({ usuarioId: PESSOA, chave: CHAVE, despesaId: DESPESA, decisao: 'aprovada', motivo: null }),
    );
    assert.deepEqual(resultado, { ok: false, erro: { codigo: 'despesa_nao_encontrada' } });
  });
});
