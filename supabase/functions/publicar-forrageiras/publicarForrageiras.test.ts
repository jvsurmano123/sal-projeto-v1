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
  TABELA_DO_NUCLEO,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirEditarForrageiras } from '../editar-forrageiras/editarForrageiras.ts';
import { definirPublicarForrageiras } from './publicarForrageiras.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaVersaoPublicadaDoPadrao);

function comDiferimentoDaAngola(diferimento: number) {
  return {
    forrageiras: TABELA_DO_NUCLEO.forrageiras.map((forrageira) =>
      forrageira.codigo === 'angola'
        ? { ...forrageira, parametros: { ...forrageira.parametros, diferimento } }
        : forrageira,
    ),
  };
}

async function rascunhoEditadoPelaDiretoriaTecnica(tabela = TABELA_DO_NUCLEO) {
  const cenario = montarServidorDosPadroesEmMemoria(DIRETORIA_TECNICA);
  await chamarFuncao(definirEditarForrageiras(cenario.servidor), { tabela });
  return {
    ...cenario,
    publicar: definirPublicarForrageiras(cenario.servidor),
    editar: definirEditarForrageiras(cenario.servidor),
  };
}

Deno.test('D-047 · D-216 · ENG-103 · T-602 · publicar-forrageiras cria a versão nova da tabela', async (t) => {
  await t.step('diretoria técnica publica: 200 com a versão 1 vigente no dia da Máxima', async () => {
    const { publicar, forrageiras } = await rascunhoEditadoPelaDiretoriaTecnica();

    const { status, corpo } = await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });

    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { versao: 1, vigenteDesde: '2027-01-10' } });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.equal(forrageiras.documento()?.rascunho, null);
  });

  await t.step('D-047 · publicar de novo cria a versão 2 e a versão 1 fica igual', async () => {
    const { publicar, editar, forrageiras } = await rascunhoEditadoPelaDiretoriaTecnica();
    await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });
    const versao1 = forrageiras.documento()?.versoes[0];
    await chamarFuncao(editar, { tabela: comDiferimentoDaAngola(2_500) });

    const { corpo } = await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });

    assert.deepEqual(corpo, { ok: true, dados: { versao: 2, vigenteDesde: '2027-01-10' } });
    assert.deepEqual(forrageiras.documento()?.versoes[0], versao1);
    assert.deepEqual(forrageiras.documento()?.versoes[1]?.conteudo, comDiferimentoDaAngola(2_500));
  });

  for (const [nome, perfil] of [
    ['consultor', CONSULTOR_DA_FAZENDA],
    ['gestor', GESTOR],
    ['diretoria', DIRETORIA],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste]>) {
    await t.step(`D-046 · só a diretoria técnica publica: ${nome} recebe 403 e nada muda`, async () => {
      const { publicar, forrageiras, trocarPerfil } = await rascunhoEditadoPelaDiretoriaTecnica();
      trocarPerfil(perfil);

      const { status, corpo } = await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });

      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_papel_na_equipe' }] });
      assert.deepEqual(forrageiras.documento()?.versoes, []);
    });
  }

  await t.step('ENG-090 · repetir a publicação não cria outra versão: 422 sem_rascunho', async () => {
    const { publicar, forrageiras } = await rascunhoEditadoPelaDiretoriaTecnica();
    await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });

    const { status, corpo } = await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_rascunho' }] });
    assert.equal(forrageiras.documento()?.versoes.length, 1);
  });

  await t.step('D-913 · diferimento acima da produção: 422 com a forrageira e o motivo', async () => {
    const { publicar, forrageiras } = await rascunhoEditadoPelaDiretoriaTecnica(comDiferimentoDaAngola(9_500));

    const { status, corpo } = await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA });

    assert.equal(status, 422);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'conteudo_invalido', campo: 'angola', detalhe: 'forrageira_invalida' }],
    });
    assert.deepEqual(forrageiras.documento()?.versoes, []);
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
    const { publicar, forrageiras } = await rascunhoEditadoPelaDiretoriaTecnica();

    const { status } = await chamarFuncao(publicar, { fuso: FUSO_DA_MAXIMA }, '');

    assert.equal(status, 401);
    assert.deepEqual(forrageiras.documento()?.versoes, []);
  });
});
