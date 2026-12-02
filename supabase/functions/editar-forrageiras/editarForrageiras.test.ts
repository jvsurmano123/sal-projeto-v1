import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoRascunhoDasForrageiras } from '@central/contratos';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  DIRETORIA,
  DIRETORIA_TECNICA,
  GESTOR,
  montarServidorDosPadroesEmMemoria,
  TABELA_DO_NUCLEO,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirEditarForrageiras } from './editarForrageiras.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoRascunhoDasForrageiras);

function editarComo(perfil: PerfilDeTeste) {
  const cenario = montarServidorDosPadroesEmMemoria(perfil);
  return { ...cenario, funcao: definirEditarForrageiras(cenario.servidor) };
}

Deno.test('D-046 · D-216 · ENG-103 · T-602 · editar-forrageiras grava o rascunho da tabela', async (t) => {
  await t.step('diretoria técnica edita: 200 com o rascunho e o autor da requisição', async () => {
    const { funcao, forrageiras, autores } = editarComo(DIRETORIA_TECNICA);

    const { status, corpo } = await chamarFuncao(funcao, { tabela: TABELA_DO_NUCLEO });

    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { versaoVigente: null, baseadoNa: null, tabela: TABELA_DO_NUCLEO } });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.deepEqual(forrageiras.documento()?.rascunho, { conteudo: TABELA_DO_NUCLEO, baseadoNa: null });
    assert.deepEqual(autores, [USUARIO_DE_TESTE.id]);
  });

  for (const [nome, perfil] of [
    ['consultor', CONSULTOR_DA_FAZENDA],
    ['gestor', GESTOR],
    ['diretoria', DIRETORIA],
  ] as const) {
    await t.step(`D-046 · ${nome} não edita as forrageiras: 403 e nada gravado`, async () => {
      const { funcao, forrageiras } = editarComo(perfil);

      const { status, corpo } = await chamarFuncao(funcao, { tabela: TABELA_DO_NUCLEO });

      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_papel_na_equipe' }] });
      assert.equal(forrageiras.documento(), undefined);
    });
  }

  await t.step('entrada inválida: 400 com o campo de cada problema, antes de chamar o caso de uso', async () => {
    const { funcao, autores } = editarComo(DIRETORIA_TECNICA);
    const [braquiarao, angola] = TABELA_DO_NUCLEO.forrageiras;
    const tabela = {
      forrageiras: [
        { ...braquiarao, codigo: 'Braquiarão' },
        { ...angola, parametros: { ...angola?.parametros, alturas: 'alta' } },
      ],
    };

    const { status, corpo } = await chamarFuncao(funcao, { tabela });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [
        { codigo: 'campo_invalido', campo: 'tabela.forrageiras.0.codigo', detalhe: 'invalid_format' },
        { codigo: 'campo_invalido', campo: 'tabela.forrageiras.1.parametros.alturas', detalhe: 'invalid_union' },
      ],
    });
    assert.deepEqual(autores, []);
  });

  await t.step('sem sessão: 401 e nada gravado', async () => {
    const { funcao, forrageiras } = editarComo(DIRETORIA_TECNICA);

    const { status } = await chamarFuncao(funcao, { tabela: TABELA_DO_NUCLEO }, '');

    assert.equal(status, 401);
    assert.equal(forrageiras.documento(), undefined);
  });

  await t.step('ENG-090 · repetir a mesma edição devolve a mesma resposta e o mesmo rascunho', async () => {
    const { funcao, forrageiras } = editarComo(DIRETORIA_TECNICA);

    const primeira = await chamarFuncao(funcao, { tabela: TABELA_DO_NUCLEO });
    const rascunho = forrageiras.documento();
    const segunda = await chamarFuncao(funcao, { tabela: TABELA_DO_NUCLEO });

    assert.deepEqual(segunda.corpo, primeira.corpo);
    assert.deepEqual(forrageiras.documento(), rascunho);
  });

  await t.step('banco fora do ar: 500 defeito_interno, sem detalhe na resposta', async () => {
    const { funcao, forrageiras } = editarComo(DIRETORIA_TECNICA);
    forrageiras.falharAoLer({ codigo: 'sem_conexao' });

    const { status, corpo } = await chamarFuncao(funcao, { tabela: TABELA_DO_NUCLEO });

    assert.equal(status, 500);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'defeito_interno' }] });
  });
});
