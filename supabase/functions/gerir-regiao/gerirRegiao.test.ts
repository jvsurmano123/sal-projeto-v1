import assert from 'node:assert/strict';
import { criarRegioesEmMemoria } from '@central/aplicacao/testes/regioesEmMemoria.ts';
import { ligarRegioes } from '../_compartilhado/regioes.ts';
import { TOKEN_SO_COM_A_SENHA } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { chamarFuncao, DIRETORIA, GESTOR, type PerfilDeTeste } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGerirRegiao } from './gerirRegiao.ts';

const NORTE = '0190f3a2-7c4e-7a10-9b1d-0000000000b1';
const SUL = '0190f3a2-7c4e-7a10-9b1d-0000000000b2';

function montar(perfil: PerfilDeTeste) {
  const regioes = criarRegioesEmMemoria([[NORTE, 'Norte']]);
  const funcao = definirGerirRegiao(
    ligarRegioes({ lerUsuarioParaAutorizar: (id) => Promise.resolve({ id, ...perfil }), regioes }),
  );
  return { regioes, funcao };
}

Deno.test('gerir-regiao cria e renomeia região só pela diretoria (B1)', async (t) => {
  await t.step('a diretoria cria: 200 com o id e o nome sem espaços nas pontas', async () => {
    const { regioes, funcao } = montar(DIRETORIA);
    const { status, corpo } = await chamarFuncao(funcao, { tipo: 'criar', id: SUL, nome: '  Sul  ' });
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: SUL } });
    assert.equal(regioes.nomes.get(SUL), 'Sul');
  });

  await t.step('a diretoria renomeia: 200', async () => {
    const { regioes, funcao } = montar(DIRETORIA);
    const { status } = await chamarFuncao(funcao, { tipo: 'renomear', id: NORTE, nome: 'Norte e Nordeste' });
    assert.equal(status, 200);
    assert.equal(regioes.nomes.get(NORTE), 'Norte e Nordeste');
  });

  await t.step('o gestor é recusado: 403 sem gravar', async () => {
    const { regioes, funcao } = montar(GESTOR);
    const { status, corpo } = await chamarFuncao(funcao, { tipo: 'criar', id: SUL, nome: 'Sul' });
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_papel_na_equipe' }] });
    assert.deepEqual(regioes.gravados, []);
  });

  await t.step('nome repetido e região inexistente são recusas de regra', async () => {
    const { funcao } = montar(DIRETORIA);
    const repetido = await chamarFuncao(funcao, { tipo: 'criar', id: SUL, nome: 'norte' });
    assert.deepEqual(repetido.corpo, { ok: false, erros: [{ codigo: 'registro_recusado' }] });
    const inexistente = await chamarFuncao(funcao, { tipo: 'renomear', id: SUL, nome: 'Sul' });
    assert.deepEqual(inexistente.corpo, { ok: false, erros: [{ codigo: 'registro_nao_encontrado' }] });
  });

  await t.step('nome vazio, longo demais ou campo a mais é entrada inválida: 400', async () => {
    const { funcao } = montar(DIRETORIA);
    assert.equal((await chamarFuncao(funcao, { tipo: 'criar', id: SUL, nome: '   ' })).status, 400);
    assert.equal((await chamarFuncao(funcao, { tipo: 'criar', id: SUL, nome: 'x'.repeat(81) })).status, 400);
    assert.equal((await chamarFuncao(funcao, { tipo: 'criar', id: SUL, nome: 'Sul', extra: 1 })).status, 400);
    assert.equal((await chamarFuncao(funcao, { tipo: 'apagar', id: SUL })).status, 400);
  });

  await t.step('D-740 · a diretoria só com a senha não grava', async () => {
    const { regioes, funcao } = montar(DIRETORIA);
    const { status } = await chamarFuncao(funcao, { tipo: 'criar', id: SUL, nome: 'Sul' }, TOKEN_SO_COM_A_SENHA);
    assert.equal(status, 403);
    assert.deepEqual(regioes.gravados, []);
  });

  await t.step('sem sessão: 401', async () => {
    const { funcao } = montar(DIRETORIA);
    assert.equal((await chamarFuncao(funcao, { tipo: 'criar', id: SUL, nome: 'Sul' }, '')).status, 401);
  });
});
