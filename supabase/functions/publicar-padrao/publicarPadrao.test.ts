import assert from 'node:assert/strict';
import { esquemaDaVersaoPublicadaDoPadrao, esquemaDeRespostaDaFuncao } from '@central/contratos';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  DIRETORIA,
  DIRETORIA_TECNICA,
  FUSO_DA_MAXIMA,
  GESTOR,
  montarServidorDosPadroesEmMemoria,
  PADRAO_DO_NUCLEO,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirEditarPadrao } from '../editar-padrao/editarPadrao.ts';
import { definirPublicarPadrao } from './publicarPadrao.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaVersaoPublicadaDoPadrao);

async function rascunhoEditadoPelaDiretoriaTecnica(padrao = PADRAO_DO_NUCLEO) {
  const cenario = montarServidorDosPadroesEmMemoria(DIRETORIA_TECNICA);
  await chamarFuncao(definirEditarPadrao(cenario.servidor), { padrao });
  return {
    ...cenario,
    publicar: definirPublicarPadrao(cenario.servidor),
    editar: definirEditarPadrao(cenario.servidor),
  };
}

Deno.test('D-047 · ENG-103 · #344 · publicar-padrao cria a versão nova do padrão de manejo', async (t) => {
  await t.step('diretoria técnica publica: 200 com a versão 1 vigente no dia da Máxima', async () => {
    const { publicar, padroes } = await rascunhoEditadoPelaDiretoriaTecnica();

    const { status, corpo } = await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });

    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { versao: 1, vigenteDesde: '2027-01-10' } });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.equal(padroes.documento()?.rascunho, null);
  });

  await t.step('D-047 · publicar de novo cria a versão 2 e a versão 1 fica igual', async () => {
    const { publicar, editar, padroes } = await rascunhoEditadoPelaDiretoriaTecnica();
    await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });
    const versao1 = padroes.documento()?.versoes[0];
    const consumoNovo = { ...PADRAO_DO_NUCLEO.parametros, consumoDoPesoVivo: 0.024 };
    await chamarFuncao(editar, { padrao: { ...PADRAO_DO_NUCLEO, parametros: consumoNovo } });

    const { corpo } = await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });

    assert.deepEqual(corpo, { ok: true, dados: { versao: 2, vigenteDesde: '2027-01-10' } });
    assert.deepEqual(padroes.documento()?.versoes[0], versao1);
    assert.equal(padroes.documento()?.versoes[1]?.conteudo.parametros.consumoDoPesoVivo, 0.024);
  });

  for (const [nome, perfil] of [
    ['consultor', CONSULTOR_DA_FAZENDA],
    ['gestor', GESTOR],
    ['diretoria', DIRETORIA],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste]>) {
    await t.step(`D-046 · só a diretoria técnica publica: ${nome} recebe 403 e nada muda`, async () => {
      const { publicar, padroes, trocarPerfil } = await rascunhoEditadoPelaDiretoriaTecnica();
      trocarPerfil(perfil);

      const { status, corpo } = await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });

      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_papel_na_equipe' }] });
      assert.deepEqual(padroes.documento()?.versoes, []);
    });
  }

  await t.step('ENG-090 · repetir a publicação não cria outra versão: 422 sem_rascunho', async () => {
    const { publicar, padroes } = await rascunhoEditadoPelaDiretoriaTecnica();
    await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });

    const { status, corpo } = await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_rascunho' }] });
    assert.equal(padroes.documento()?.versoes.length, 1);
  });

  await t.step('rascunho fora da regra: 422 conteudo_invalido com o campo e o motivo', async () => {
    const parametros = { ...PADRAO_DO_NUCLEO.parametros, consumoDoPesoVivo: 0 };
    const { publicar, padroes } = await rascunhoEditadoPelaDiretoriaTecnica({ ...PADRAO_DO_NUCLEO, parametros });

    const { status, corpo } = await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });

    assert.equal(status, 422);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'conteudo_invalido', campo: 'consumoDoPesoVivo', detalhe: 'parametro_de_manejo_invalido' }],
    });
    assert.deepEqual(padroes.documento()?.versoes, []);
  });

  await t.step('fuso que não existe: 400 no campo fuso', async () => {
    const { publicar } = await rascunhoEditadoPelaDiretoriaTecnica();

    const { status, corpo } = await chamarFuncao(publicar, { fuso: 'America/Atlantida' });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'campo_invalido', campo: 'fuso', detalhe: 'fuso_invalido' }],
    });
  });

  await t.step('sem sessão: 401 e nada publicado', async () => {
    const { publicar, padroes } = await rascunhoEditadoPelaDiretoriaTecnica();

    const { status } = await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA }, '');

    assert.equal(status, 401);
    assert.deepEqual(padroes.documento()?.versoes, []);
  });
});
