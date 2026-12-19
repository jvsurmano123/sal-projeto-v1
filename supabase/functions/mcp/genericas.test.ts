import assert from 'node:assert/strict';
import { esquemaDoOpenApiDoBanco } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { conteudoDoResultado } from './conteudo.ts';
import { detalhesNoBanco, nomesNoBanco, respostaDaFerramenta } from './genericas.ts';

const OPEN_API = esquemaDoOpenApiDoBanco.parse({
  definitions: {
    fazenda: { properties: { id: { type: 'string', format: 'uuid' }, nome: { type: 'string', format: 'text' } } },
    lote: { properties: { id: { type: 'string', format: 'uuid' } } },
  },
  paths: {
    '/fazenda': {},
    '/rpc/buscar_na_central': {
      post: {
        parameters: [{ in: 'body', schema: { properties: { p_termo: { format: 'text' } }, required: ['p_termo'] } }],
      },
    },
  },
});

Deno.test('ADR 0011 · listar_dados resume a descrição do banco', async (t) => {
  await t.step('sem filtro: só os nomes das tabelas e das funções', () => {
    const resumo = nomesNoBanco(OPEN_API);
    assert.deepEqual(resumo.tabelas, ['fazenda', 'lote']);
    assert.deepEqual(resumo.funcoes, ['buscar_na_central']);
  });

  await t.step('com filtro: as colunas e os parâmetros do que casa', () => {
    assert.deepEqual(detalhesNoBanco(OPEN_API, 'Fazenda'), {
      tabelas: [
        {
          nome: 'fazenda',
          colunas: [
            { nome: 'id', tipo: 'uuid' },
            { nome: 'nome', tipo: 'text' },
          ],
        },
      ],
      funcoes: [],
    });
    assert.deepEqual(detalhesNoBanco(OPEN_API, 'buscar').funcoes, [
      { nome: 'buscar_na_central', parametros: [{ nome: 'p_termo', tipo: 'text' }] },
    ]);
  });
});

Deno.test('ADR 0011 · a recusa do banco vira erro de ferramenta legível', () => {
  assert.deepEqual(respostaDaFerramenta(sucesso([{ id: 1 }])), { ok: true, valor: [{ id: 1 }] });
  const recusada = respostaDaFerramenta(falha({ status: 403, mensagem: 'permission denied' }));
  assert.equal(recusada.ok, false);
  assert.equal(recusada.erro.tipo, 'sem_permissao');
  assert.equal(recusada.erro.erros[0].detalhe, '403 permission denied');
  const regra = respostaDaFerramenta(falha({ status: 400, mensagem: 'coluna inexistente' }));
  assert.equal(regra.ok, false);
  assert.equal(regra.erro.tipo, 'regra');
});

Deno.test('ADR 0011 · PDF em base64 volta como arquivo anexo, fora do texto', () => {
  const conteudo = conteudoDoResultado({ nome: 'pbc.pdf', pdfEmBase64: 'JVBERi0=' });
  assert.deepEqual(conteudo, [
    { type: 'text', text: JSON.stringify({ nome: 'pbc.pdf', arquivo: 'anexado como recurso: pbc.pdf' }) },
    { type: 'resource', resource: { uri: 'central://arquivo/pbc.pdf', mimeType: 'application/pdf', blob: 'JVBERi0=' } },
  ]);
  assert.deepEqual(conteudoDoResultado({ id: 1 }), [{ type: 'text', text: '{"id":1}' }]);
});
