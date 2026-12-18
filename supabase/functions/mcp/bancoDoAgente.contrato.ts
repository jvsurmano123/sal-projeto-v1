import assert from 'node:assert/strict';
import { esquemaDeConsultarDados } from '@central/contratos';
import { comporLeiturasDoAgente } from '../_compartilhado/composicao.ts';
import { resumirOpenApi } from './genericas.ts';

const CHAVE_DE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

Deno.test('ADR 0011 · as ferramentas genéricas falam com o PostgREST local', async (t) => {
  const leituras = comporLeiturasDoAgente();

  await t.step('listar_dados lê a descrição do schema central', async () => {
    const resumo = resumirOpenApi(await leituras.lerOpenApi(), undefined);
    assert.ok(resumo.tabelas.includes('fazenda'));
    assert.ok(resumo.funcoes.includes('buscar_na_central'));
  });

  await t.step('consultar_dados devolve linhas da tabela pedida', async () => {
    const pedido = esquemaDeConsultarDados.parse({ tabela: 'fazenda', colunas: 'id, nome', limite: 1 });
    const resposta = await leituras.consultar(CHAVE_DE_SERVICO, pedido);
    assert.equal(resposta.ok, true);
    assert.ok(Array.isArray(resposta.valor));
  });

  await t.step('tabela que não existe: recusa do banco, sem exceção', async () => {
    const pedido = esquemaDeConsultarDados.parse({ tabela: 'tabela_que_nao_existe' });
    const resposta = await leituras.consultar(CHAVE_DE_SERVICO, pedido);
    assert.equal(resposta.ok, false);
    assert.ok(resposta.erro.status >= 400 && resposta.erro.status < 500);
  });

  await t.step('chamar_funcao_do_banco chama a RPC pelo nome', async () => {
    const resposta = await leituras.chamarFuncao(CHAVE_DE_SERVICO, {
      funcao: 'texto_da_busca_na_central',
      argumentos: { p_texto: 'Fazenda São João' },
    });
    assert.equal(resposta.ok, true);
    assert.equal(typeof resposta.valor, 'string');
  });
});
