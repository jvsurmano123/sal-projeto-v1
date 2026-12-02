import assert from 'node:assert/strict';
import { faltaOSegundoFator, tokenDaRequisicao } from './autenticacao.ts';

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

Deno.test('D-740 · ENG-178 · a equipe Máxima só grava com o segundo fator confirmado (aal2)', async (t) => {
  const USUARIO = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';
  const consultas: string[] = [];
  const exige = (usuarioId: string) => {
    consultas.push(usuarioId);
    return Promise.resolve(true);
  };
  const naoExige = () => Promise.resolve(false);

  await t.step('sessão aal1 de quem precisa de segundo fator: falta o segundo fator', async () => {
    assert.equal(await faltaOSegundoFator({ id: USUARIO, nivelDaSessao: 'aal1' }, exige), true);
  });

  await t.step('sessão aal1 de usuário da fazenda: não falta nada', async () => {
    assert.equal(await faltaOSegundoFator({ id: USUARIO, nivelDaSessao: 'aal1' }, naoExige), false);
  });

  await t.step('sessão aal2 não falta nada e nem consulta o banco', async () => {
    consultas.length = 0;
    assert.equal(await faltaOSegundoFator({ id: USUARIO, nivelDaSessao: 'aal2' }, exige), false);
    assert.deepEqual(consultas, []);
  });
});
