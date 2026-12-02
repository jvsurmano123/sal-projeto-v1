import assert from 'node:assert/strict';
import { tokenDaRequisicao } from './autenticacao.ts';

const requisicaoCom = (autorizacao?: string) =>
  new Request('http://local/funcao', autorizacao ? { headers: { authorization: autorizacao } } : {});

Deno.test('ENG-171 · token da sessão vem do cabeçalho Authorization: Bearer', async (t) => {
  await t.step('lê o token do Bearer, sem diferenciar maiúsculas no prefixo', () => {
    assert.equal(tokenDaRequisicao(requisicaoCom('Bearer abc.def.ghi')), 'abc.def.ghi');
    assert.equal(tokenDaRequisicao(requisicaoCom('bearer abc.def.ghi')), 'abc.def.ghi');
  });

  await t.step('sem cabeçalho, com outro esquema ou com token vazio não há token', () => {
    assert.equal(tokenDaRequisicao(requisicaoCom()), undefined);
    assert.equal(tokenDaRequisicao(requisicaoCom('Basic dXN1YXJpbzpzZW5oYQ==')), undefined);
    assert.equal(tokenDaRequisicao(requisicaoCom('Bearer ')), undefined);
    assert.equal(tokenDaRequisicao(requisicaoCom('Bearer a b')), undefined);
  });
});
