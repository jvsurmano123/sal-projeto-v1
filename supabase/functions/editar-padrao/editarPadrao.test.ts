import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoRascunhoDoPadrao } from '@central/contratos';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  DIRETORIA,
  DIRETORIA_TECNICA,
  GESTOR,
  montarServidorDosPadroesEmMemoria,
  PADRAO_DO_NUCLEO,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirEditarPadrao } from './editarPadrao.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoRascunhoDoPadrao);

function editarComo(perfil: PerfilDeTeste) {
  const cenario = montarServidorDosPadroesEmMemoria(perfil);
  return { ...cenario, funcao: definirEditarPadrao(cenario.servidor) };
}

Deno.test('D-046 · ENG-103 · #344 · editar-padrao grava o rascunho do padrão de manejo', async (t) => {
  await t.step(
    'diretoria técnica edita: 200 com o rascunho no formato da resposta e o autor da requisição',
    async () => {
      const { funcao, padroes, autores } = editarComo(DIRETORIA_TECNICA);

      const { status, corpo } = await chamarFuncao(funcao, { padrao: PADRAO_DO_NUCLEO });

      assert.equal(status, 200);
      assert.deepEqual(corpo, { ok: true, dados: { versaoVigente: null, baseadoNa: null, padrao: PADRAO_DO_NUCLEO } });
      assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
      assert.deepEqual(padroes.documento()?.rascunho, { conteudo: PADRAO_DO_NUCLEO, baseadoNa: null });
      assert.deepEqual(autores, [USUARIO_DE_TESTE.id]);
    },
  );

  for (const [nome, perfil] of [
    ['consultor', CONSULTOR_DA_FAZENDA],
    ['gestor', GESTOR],
    ['diretoria', DIRETORIA],
  ] as const) {
    await t.step(`D-046 · ${nome} não edita o padrão: 403 e nada gravado`, async () => {
      const { funcao, padroes } = editarComo(perfil);

      const { status, corpo } = await chamarFuncao(funcao, { padrao: PADRAO_DO_NUCLEO });

      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_papel_na_equipe' }] });
      assert.equal(padroes.documento(), undefined);
    });
  }

  await t.step('entrada inválida: 400 com o campo de cada problema, antes de chamar o caso de uso', async () => {
    const { funcao, autores } = editarComo(DIRETORIA_TECNICA);
    const padrao = {
      ...PADRAO_DO_NUCLEO,
      parametros: { ...PADRAO_DO_NUCLEO.parametros, consumoDoPesoVivo: 0.02501 },
      curvasDeGanho: [{ ...PADRAO_DO_NUCLEO.curvasDeGanho[0], grupo: 'repasse' }],
    };

    const { status, corpo } = await chamarFuncao(funcao, { padrao });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [
        { codigo: 'campo_invalido', campo: 'padrao.parametros.consumoDoPesoVivo', detalhe: 'custom' },
        { codigo: 'campo_invalido', campo: 'padrao.curvasDeGanho.0.grupo', detalhe: 'invalid_format' },
      ],
    });
    assert.deepEqual(autores, []);
  });

  await t.step('sem sessão: 401 e nada gravado', async () => {
    const { funcao, padroes } = editarComo(DIRETORIA_TECNICA);

    const { status } = await chamarFuncao(funcao, { padrao: PADRAO_DO_NUCLEO }, '');

    assert.equal(status, 401);
    assert.equal(padroes.documento(), undefined);
  });

  await t.step('ENG-090 · repetir a mesma edição devolve a mesma resposta e o mesmo rascunho', async () => {
    const { funcao, padroes } = editarComo(DIRETORIA_TECNICA);

    const primeira = await chamarFuncao(funcao, { padrao: PADRAO_DO_NUCLEO });
    const rascunho = padroes.documento();
    const segunda = await chamarFuncao(funcao, { padrao: PADRAO_DO_NUCLEO });

    assert.deepEqual(segunda.corpo, primeira.corpo);
    assert.deepEqual(padroes.documento(), rascunho);
  });

  await t.step('banco fora do ar: 500 defeito_interno, sem detalhe na resposta', async () => {
    const { funcao, padroes } = editarComo(DIRETORIA_TECNICA);
    padroes.falharAoLer({ codigo: 'sem_conexao' });

    const { status, corpo } = await chamarFuncao(funcao, { padrao: PADRAO_DO_NUCLEO });

    assert.equal(status, 500);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'defeito_interno' }] });
  });
});
