import assert from 'node:assert/strict';
import { CAMPOS_PERMITIDOS_NOS_DADOS_TECNICOS } from '@central/contratos';
import { falha } from '@central/dominio';
import { montarChamadosEmMemoria } from '../_compartilhado/testes/chamadosEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirAbrirChamado } from './abrirChamado.ts';

const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c0a1';
const CHAMADO = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const JWT_DE_TESTE = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiJ0ZXN0ZSJ9', 'assinatura-de-teste'].join('.');

const DADOS = {
  versao: 'abc1234',
  aparelho: 'Android 13 · Chrome 130',
  tela: '360x800',
  conexao: 'online',
  ultimoErro: null,
};

const PEDIDO = {
  chave: CHAVE,
  id: CHAMADO,
  rota: '/despesas',
  descricao: 'A tela travou ao enviar.',
  dadosTecnicos: DADOS,
};

function montar(comportamento = {}) {
  const cenario = montarChamadosEmMemoria(comportamento);
  return { ...cenario, funcao: definirAbrirChamado(cenario.servidor) };
}

Deno.test('D-962 · abrir-chamado leva a descrição, a rota e os dados técnicos sem segredo', async (t) => {
  await t.step('abre o chamado do usuário logado e devolve o id', async () => {
    const { funcao, chamadas } = montar();
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: CHAMADO } });
    assert.deepEqual(chamadas.aberturas, [
      {
        usuarioId: '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70',
        chave: CHAVE,
        chamadoId: CHAMADO,
        rota: '/despesas',
        descricao: 'A tela travou ao enviar.',
        dadosTecnicos: DADOS,
      },
    ]);
  });

  await t.step('campo fora da lista permitida (token, senha, chave) é recusado: 400', async () => {
    const { funcao, chamadas } = montar();
    for (const extra of [{ token: JWT_DE_TESTE }, { senha: 'qualquer' }, { chave: 'sb_secret_teste' }]) {
      const pedido = { ...PEDIDO, dadosTecnicos: { ...DADOS, ...extra } };
      assert.equal((await chamarFuncao(funcao, pedido)).status, 400);
    }
    assert.equal(chamadas.aberturas.length, 0);
  });

  await t.step('os dados gravados têm só os campos permitidos e nenhum segredo nos valores', async () => {
    const { funcao, chamadas } = montar();
    const pedido = {
      ...PEDIDO,
      rota: '/despesas?access_token=segredo-de-teste',
      descricao: `Deu erro com o token: ${JWT_DE_TESTE}`,
      dadosTecnicos: { ...DADOS, ultimoErro: `Bearer ${JWT_DE_TESTE} senha=segredo-de-teste` },
    };
    assert.equal((await chamarFuncao(funcao, pedido)).status, 200);
    const [abertura] = chamadas.aberturas;
    assert.ok(abertura !== undefined);
    assert.deepEqual(Object.keys(abertura.dadosTecnicos), [...CAMPOS_PERMITIDOS_NOS_DADOS_TECNICOS]);
    const gravado = JSON.stringify(abertura);
    assert.equal(gravado.includes(JWT_DE_TESTE), false);
    assert.equal(gravado.includes('segredo-de-teste'), false);
    assert.equal(abertura.rota, '/despesas');
  });

  await t.step('pessoa inativa: 403; chave reaproveitada: 409; sem sessão: 401; sem descrição: 400', async () => {
    const inativa = montar({ abrir: () => Promise.resolve(falha({ codigo: 'acao_fora_do_perfil' })) });
    assert.equal((await chamarFuncao(inativa.funcao, PEDIDO)).status, 403);
    const repetida = montar({ abrir: () => Promise.resolve(falha({ codigo: 'chave_reutilizada' })) });
    assert.equal((await chamarFuncao(repetida.funcao, PEDIDO)).status, 409);
    const { funcao } = montar();
    assert.equal((await chamarFuncao(funcao, PEDIDO, '')).status, 401);
    assert.equal((await chamarFuncao(funcao, { ...PEDIDO, descricao: '   ' })).status, 400);
  });
});
