import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import {
  cofreDeTokensDoServidor,
  conferirSenhaComClienteDescartavel,
  criarRepositorioDeConvitesSupabase,
  detalhesDoJson,
  linhaDoConvite,
} from './convitesSupabase.ts';

Deno.test('convitesSupabase', async (t) => {
  await t.step('o token tem 43 caracteres base64url e o resumo é o SHA-256 em hexadecimal', async () => {
    const { token, resumo } = await cofreDeTokensDoServidor.sortear();
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.match(resumo, /^[0-9a-f]{64}$/);
    assert.equal(await cofreDeTokensDoServidor.resumir(token), resumo);
    assert.equal(
      await cofreDeTokensDoServidor.resumir('abc'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  await t.step('o convite vai e volta do banco com o alvo certo', () => {
    const detalhes = detalhesDoJson({
      id: 'c1',
      versao: 1,
      alvo: 'maxima',
      fazendaId: null,
      perfil: null,
      retiros: [],
      regiaoId: 'r1',
      papelMaxima: 'consultor',
      email: 'a@b.com',
      nome: 'Ana',
      criadoPor: 'g1',
      expiraEm: '2026-12-10T12:00:00+00:00',
      situacao: 'pendente',
      quemConvidou: 'Gestor',
      fazenda: null,
      regiao: 'Norte',
      nomesDosRetiros: [],
    });
    assert.ok(detalhes !== null);
    assert.equal(detalhes.lugar, 'Norte');
    assert.equal(detalhes.expiraEm, '2026-12-10T12:00:00.000Z');
    assert.deepEqual(linhaDoConvite(detalhes), {
      id: 'c1',
      alvo: 'maxima',
      fazenda_id: null,
      perfil: null,
      retiros: [],
      regiao_id: 'r1',
      papel_maxima: 'consultor',
      email: 'a@b.com',
      nome: 'Ana',
      expira_em: '2026-12-10T12:00:00.000Z',
    });
    assert.equal(detalhesDoJson(null), null);
  });

  await t.step('convite da Maxima sem região (diretoria, técnica e suporte) não grava região', () => {
    const semRegiao = detalhesDoJson({
      id: 'c2',
      versao: 1,
      alvo: 'maxima',
      fazendaId: null,
      perfil: null,
      retiros: [],
      regiaoId: null,
      papelMaxima: 'suporte',
      email: 's@b.com',
      nome: 'Suporte',
      criadoPor: 'd1',
      expiraEm: '2026-12-10T12:00:00+00:00',
      situacao: 'pendente',
      quemConvidou: 'Diretoria',
      fazenda: null,
      regiao: null,
      nomesDosRetiros: [],
    });
    assert.ok(semRegiao !== null);
    assert.deepEqual(semRegiao.alvo, { tipo: 'maxima', papel: 'suporte', regiaoId: null });
    assert.equal(linhaDoConvite(semRegiao).regiao_id, null);
  });

  await t.step('conferir a senha usa um cliente descartável, criado a cada conferência', async () => {
    let fabricados = 0;
    const entrar = conferirSenhaComClienteDescartavel(() => {
      fabricados += 1;
      return {
        auth: {
          signInWithPassword: () => Promise.resolve({ data: { user: { id: 'existente' } }, error: null }),
        },
      };
    });
    assert.deepEqual(await entrar('a@b.com', 'senha-forte'), { ok: true, valor: 'existente' });
    assert.equal(fabricados, 1);
  });

  await t.step('senha errada volta senha_invalida', async () => {
    const entrar = conferirSenhaComClienteDescartavel(() => ({
      auth: {
        signInWithPassword: () =>
          Promise.resolve({ data: { user: null }, error: { message: 'Invalid login credentials' } }),
      },
    }));
    assert.deepEqual(await entrar('a@b.com', 'errada'), { ok: false, erro: { codigo: 'senha_invalida' } });
  });
});

Deno.test('E16.4.1 · D-1044 · aceitar convite para a fazenda da exclusão LGPD vira registro_recusado', async () => {
  const respostas = {
    'rpc/aceitar_convite': () => Response.json({ code: 'LG005', message: 'exclusão LGPD' }, { status: 400 }),
  };
  await comPostgrestFalso(respostas, async (url) => {
    const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
    const aceito = await criarRepositorioDeConvitesSupabase(cliente).aceitar('c1', 'u1', 'Nome');
    if (aceito.ok) throw new Error('deveria recusar');
    assert.equal(aceito.erro.codigo, 'registro_recusado');
  });
});
