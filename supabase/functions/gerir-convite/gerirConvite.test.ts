import assert from 'node:assert/strict';
import { criarEnviarConvitePorEmail } from '@central/aplicacao';
import { criarEnviadorDeEmailEmMemoria } from '@central/aplicacao/testes/enviadorDeEmailEmMemoria.ts';
import { montarConvitesEmMemoria, TOKEN_DO_CONVITE } from '../_compartilhado/testes/convitesEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  DIRETORIA,
  GESTOR,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGerirConvite } from './gerirConvite.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000e1';
const REGIAO = '0190f3a2-7c4e-7a10-9b1d-0000000000e2';
const DONO: PerfilDeTeste = {
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DA_CARTEIRA, perfil: 'admin', retiros: [] }],
};
const CRIAR = {
  tipo: 'criar',
  id: ID,
  email: 'pessoa@fazenda.com',
  nome: 'Pessoa',
  alvo: { tipo: 'fazenda', fazendaId: FAZENDA_DA_CARTEIRA, perfil: 'vaqueiro', retiros: [] },
};

Deno.test('gerir-convite cria e revoga convites', async (t) => {
  await t.step('o dono cria: 200 com o token uma vez e só o resumo guardado', async () => {
    const { servidor, convites } = montarConvitesEmMemoria(DONO);
    const { status, corpo } = await chamarFuncao(definirGerirConvite(servidor), CRIAR);
    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { id: ID, token: TOKEN_DO_CONVITE, expiraEm: '2027-01-17T16:00:00.000Z' },
    });
    assert.deepEqual([...convites.porResumo.keys()], [`resumo:${TOKEN_DO_CONVITE}`]);
  });

  await t.step('o gerente é recusado: 403', async () => {
    const { servidor } = montarConvitesEmMemoria(GERENTE_DA_FAZENDA);
    assert.equal((await chamarFuncao(definirGerirConvite(servidor), CRIAR)).status, 403);
  });

  await t.step('o gestor convida consultor e não convida gestor', async () => {
    const { servidor } = montarConvitesEmMemoria(GESTOR);
    const consultor = { ...CRIAR, alvo: { tipo: 'maxima', papel: 'consultor', regiaoId: REGIAO } };
    assert.equal((await chamarFuncao(definirGerirConvite(servidor), consultor)).status, 200);
    const gestor = { ...CRIAR, alvo: { tipo: 'maxima', papel: 'gestor', regiaoId: REGIAO } };
    assert.equal((await chamarFuncao(definirGerirConvite(servidor), gestor)).status, 403);
  });

  await t.step(
    'D-1003 · B4 · o admin convida outro admin; o consultor responsável convida o dono; o gerente não',
    async () => {
      const admin = { ...CRIAR, alvo: { ...CRIAR.alvo, perfil: 'admin' } };
      assert.equal(
        (await chamarFuncao(definirGerirConvite(montarConvitesEmMemoria(DONO).servidor), admin)).status,
        200,
      );
      const consultor = montarConvitesEmMemoria(CONSULTOR_DA_FAZENDA).servidor;
      assert.equal((await chamarFuncao(definirGerirConvite(consultor), admin)).status, 200);
      assert.equal((await chamarFuncao(definirGerirConvite(consultor), CRIAR)).status, 403);
      const gerente = montarConvitesEmMemoria(GERENTE_DA_FAZENDA).servidor;
      assert.equal((await chamarFuncao(definirGerirConvite(gerente), admin)).status, 403);
    },
  );

  await t.step('e-mail inválido é 422', async () => {
    const { servidor } = montarConvitesEmMemoria(DONO);
    const { status, corpo } = await chamarFuncao(definirGerirConvite(servidor), { ...CRIAR, email: 'x' });
    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'email_invalido' }] });
  });

  await t.step('revogar confere a versão: 409 com a antiga, 200 com a atual', async () => {
    const { servidor } = montarConvitesEmMemoria(DONO);
    const funcao = definirGerirConvite(servidor);
    await chamarFuncao(funcao, CRIAR);
    assert.equal((await chamarFuncao(funcao, { tipo: 'revogar', id: ID, versao: 3 })).status, 409);
    const { corpo } = await chamarFuncao(funcao, { tipo: 'revogar', id: ID, versao: 1 });
    assert.deepEqual(corpo, { ok: true, dados: { id: ID, versao: 2 } });
  });

  await t.step('sem sessão: 401', async () => {
    const { servidor } = montarConvitesEmMemoria(DONO);
    assert.equal((await chamarFuncao(definirGerirConvite(servidor), CRIAR, '')).status, 401);
  });
});

const CONSULTOR_DA_MAXIMA = {
  ...CRIAR,
  email: 'nova@maxima.com',
  alvo: { tipo: 'maxima', papel: 'consultor', regiaoId: REGIAO },
};

Deno.test('B1 · gerir-convite recusa na hora e envia o convite da Máxima por e-mail', async (t) => {
  await t.step('e-mail de quem já está na equipe: 422 email_indisponivel, nada gravado', async () => {
    const { servidor, convites } = montarConvitesEmMemoria(DIRETORIA, {
      situacoesDosEmails: { 'nova@maxima.com': 'na_equipe' },
    });
    const { status, corpo } = await chamarFuncao(definirGerirConvite(servidor), CONSULTOR_DA_MAXIMA);
    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'email_indisponivel' }] });
    assert.equal(convites.porResumo.size, 0);
  });

  await t.step('e-mail de usuário de fazenda: o mesmo 422 email_indisponivel', async () => {
    const { servidor } = montarConvitesEmMemoria(DIRETORIA, { situacoesDosEmails: { 'nova@maxima.com': 'fazenda' } });
    const { corpo } = await chamarFuncao(definirGerirConvite(servidor), CONSULTOR_DA_MAXIMA);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'email_indisponivel' }] });
  });

  await t.step('convite da Máxima criado: e-mail com o link e emailEnviado na resposta', async () => {
    const enviador = criarEnviadorDeEmailEmMemoria();
    const { servidor } = montarConvitesEmMemoria(DIRETORIA, {
      envio: {
        linkDoConvite: (token) => `https://central.maxima.test/convite/${token}`,
        enviar: criarEnviarConvitePorEmail({ enviador }),
      },
    });
    const { status, corpo } = await chamarFuncao(definirGerirConvite(servidor), CONSULTOR_DA_MAXIMA);
    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { id: ID, token: TOKEN_DO_CONVITE, expiraEm: '2027-01-17T16:00:00.000Z', emailEnviado: true },
    });
    assert.ok(enviador.enviados[0]?.texto.includes(`https://central.maxima.test/convite/${TOKEN_DO_CONVITE}`));
  });

  await t.step('falha do fornecedor não derruba: 200 com emailEnviado falso', async () => {
    const enviador = criarEnviadorDeEmailEmMemoria({ falha: { codigo: 'tempo_esgotado' } });
    const { servidor, convites } = montarConvitesEmMemoria(DIRETORIA, {
      envio: {
        linkDoConvite: (token) => `https://x.test/convite/${token}`,
        enviar: criarEnviarConvitePorEmail({ enviador }),
      },
    });
    const { status, corpo } = await chamarFuncao(definirGerirConvite(servidor), CONSULTOR_DA_MAXIMA);
    assert.equal(status, 200);
    assert.equal(Reflect.get(Reflect.get(Object(corpo), 'dados'), 'emailEnviado'), false);
    assert.equal(convites.porResumo.size, 1);
  });
});
