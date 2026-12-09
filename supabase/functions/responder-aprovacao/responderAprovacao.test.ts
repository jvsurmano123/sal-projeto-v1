import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao } from '@central/contratos';
import { esquemaDaRespostaDaGestao } from '../_compartilhado/gestao.ts';
import { montarGestaoEmMemoria } from '../_compartilhado/testes/gestaoEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirResponderAprovacao } from './responderAprovacao.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c4a1';
const OUTRA_CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c4a2';
const esquema = esquemaDeRespostaDaFuncao(esquemaDaRespostaDaGestao);

function pedido(fazendaId: string = FAZENDA_DA_CARTEIRA, tipo: 'abate' | 'transferencia' = 'abate') {
  return {
    chave: CHAVE,
    id: ID,
    comando: { tipo: 'pedir', pedido: { id: ID, fazendaId, tipo, titulo: '40 bois', detalhe: '' } },
  };
}

const VAQUEIRO: PerfilDeTeste = {
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DA_CARTEIRA, perfil: 'vaqueiro', retiros: [] }],
  equipeMaxima: [],
};

const VAQUEIRO_LIGA: PerfilDeTeste = {
  vinculos: [
    {
      papel: 'usuario_fazenda',
      fazendaId: FAZENDA_DA_CARTEIRA,
      perfil: 'vaqueiro',
      retiros: [],
      excecoes: { aprovar: 'liga' },
    },
  ],
  equipeMaxima: [],
};

const GERENTE_DESLIGA: PerfilDeTeste = {
  vinculos: [
    {
      papel: 'usuario_fazenda',
      fazendaId: FAZENDA_DA_CARTEIRA,
      perfil: 'gerente',
      retiros: [],
      excecoes: { aprovar: 'desliga' },
    },
  ],
  equipeMaxima: [],
};

function montar(perfil = GERENTE_DA_FAZENDA) {
  const cenario = montarGestaoEmMemoria(perfil);
  return { ...cenario, funcao: definirResponderAprovacao(cenario.servidor) };
}

function comAutor(cenario: ReturnType<typeof montarGestaoEmMemoria>, perfil: PerfilDeTeste, id: string) {
  return definirResponderAprovacao({
    ...cenario.servidor,
    lerUsuarioParaAutorizar: () => Promise.resolve({ ...perfil, id }),
  });
}

Deno.test('responder-aprovacao grava o que o domínio permite e recusa o resto', async (t) => {
  await t.step('quem pode grava: 200 com a versão 1', async () => {
    const { status, corpo } = await chamarFuncao(montar().funcao, pedido());
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: ID, versao: 1 } });
    assert.equal(esquema.safeParse(corpo).success, true);
  });

  await t.step('fora do perfil: 403', async () => {
    const { status, corpo } = await chamarFuncao(montar(CONSULTOR_DA_FAZENDA).funcao, pedido());
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
  });

  await t.step('D-066 · fazenda de outra pessoa: 403', async () => {
    const { status } = await chamarFuncao(montar().funcao, pedido(FAZENDA_DE_OUTRA_CARTEIRA));
    assert.equal(status, 403);
  });

  await t.step('sem sessão: 401; entrada fora do formato: 400', async () => {
    assert.equal((await chamarFuncao(montar().funcao, pedido(), '')).status, 401);
    assert.equal((await chamarFuncao(montar().funcao, { ...pedido(), id: 'x' })).status, 400);
  });

  await t.step('ENG-090 · repetir a chave devolve o mesmo e a chave com outro conteúdo dá 409', async () => {
    const { funcao } = montar();
    const primeira = await chamarFuncao(funcao, pedido());
    assert.deepEqual((await chamarFuncao(funcao, pedido())).corpo, primeira.corpo);
    const trocada = { ...pedido(), comando: { tipo: 'aprovar' } };
    assert.equal((await chamarFuncao(funcao, trocada)).status, 409);
  });

  await t.step('D-716 · gerente com aprovar desligado não decide a transferência: 403 tipado', async () => {
    const cenario = montar();
    const criar = comAutor(cenario, VAQUEIRO, 'solicitante');
    const aprovar = comAutor(cenario, GERENTE_DESLIGA, 'gerente');
    await chamarFuncao(criar, pedido(FAZENDA_DA_CARTEIRA, 'transferencia'));
    const { status, corpo } = await chamarFuncao(aprovar, {
      chave: OUTRA_CHAVE,
      id: ID,
      comando: { tipo: 'aprovar' },
    });
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_desligada_para_o_usuario' }] });
  });

  await t.step('D-716 · vaqueiro com aprovar ligado decide a transferência: 200', async () => {
    const cenario = montar();
    const criar = comAutor(cenario, GERENTE_DA_FAZENDA, 'solicitante');
    const aprovar = comAutor(cenario, VAQUEIRO_LIGA, 'vaqueiro');
    await chamarFuncao(criar, pedido(FAZENDA_DA_CARTEIRA, 'transferencia'));
    const { status, corpo } = await chamarFuncao(aprovar, {
      chave: OUTRA_CHAVE,
      id: ID,
      comando: { tipo: 'aprovar' },
    });
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: ID, versao: 2 } });
  });

  await t.step('D-055 · ninguém aprova o próprio pedido: 403', async () => {
    const { funcao, trocarPerfil } = montar();
    await chamarFuncao(funcao, pedido());
    trocarPerfil({
      equipeMaxima: [],
      vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DA_CARTEIRA, perfil: 'admin', retiros: [] }],
    });
    const { status, corpo } = await chamarFuncao(funcao, { chave: OUTRA_CHAVE, id: ID, comando: { tipo: 'aprovar' } });
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'pedido_da_propria_pessoa' }] });
  });
});
