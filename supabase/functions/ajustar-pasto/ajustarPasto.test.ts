import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoPastoAjustado } from '@central/contratos';
import {
  BRAQUIARAO,
  CHAVE,
  CONSULTOR_SEM_VINCULO,
  montarServidorDoCadastroEmMemoria,
  OUTRA_CHAVE,
  PASTO_DA_FAZENDA,
} from '../_compartilhado/testes/cadastroEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  GESTOR,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirAjustarPasto } from './ajustarPasto.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoPastoAjustado);

const AJUSTE_DA_BAIXADA = {
  chave: CHAVE,
  fazendaId: FAZENDA_DA_CARTEIRA,
  pastoId: PASTO_DA_FAZENDA,
  forrageiraId: BRAQUIARAO,
  fracaoDaAreaEfetiva: 0.8,
  justificativa: 'Pasto em baixada úmida produz menos que a tabela',
  valores: { producaoPotencial: 9500, diferimento: 4000 },
};

function ajustarComo(perfil: PerfilDeTeste) {
  const cenario = montarServidorDoCadastroEmMemoria(perfil);
  return { ...cenario, funcao: definirAjustarPasto(cenario.servidor) };
}

function quase(obtido: unknown, esperado: number) {
  assert.equal(typeof obtido, 'number');
  assert.ok(Math.abs(Number(obtido) - esperado) < 1e-6, `${String(obtido)} ≠ ${String(esperado)}`);
}

Deno.test('D-913 · D-216 · ENG-103 · issue 342 · ajustar-pasto grava forrageira, área efetiva e ajuste', async (t) => {
  await t.step('consultor com vínculo ajusta: 200 com o suporte novo e o ajuste gravado com o autor', async () => {
    const { funcao, cadastro } = ajustarComo(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, AJUSTE_DA_BAIXADA);

    assert.equal(status, 200);
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    const dados = esquemaDaResposta.parse(corpo);
    assert.equal(dados.ok, true);
    assert.equal(dados.dados.areaEfetivaEmHa, 80);
    assert.equal(dados.dados.parametros.producaoPotencial, 9500);
    quase(dados.dados.suporte.nasAguas, (9500 - 4000) / 150 / 0.05);
    quase(dados.dados.suporte.naSeca, 4000 / 215 / 0.05);
    assert.deepEqual(
      cadastro.parametrosGuardados().map(({ autorId, forrageiraId, ajuste }) => ({ autorId, forrageiraId, ajuste })),
      [
        {
          autorId: USUARIO_DE_TESTE.id,
          forrageiraId: BRAQUIARAO,
          ajuste: { justificativa: AJUSTE_DA_BAIXADA.justificativa, valores: AJUSTE_DA_BAIXADA.valores },
        },
      ],
    );
  });

  for (const [nome, perfil, fazendaId, codigo] of [
    ['gestor sem vínculo', GESTOR, FAZENDA_DA_CARTEIRA, 'sem_vinculo_com_a_fazenda'],
    ['consultor sem vínculo', CONSULTOR_SEM_VINCULO, FAZENDA_DA_CARTEIRA, 'sem_vinculo_com_a_fazenda'],
    [
      'consultor em fazenda de outra carteira',
      CONSULTOR_DA_FAZENDA,
      FAZENDA_DE_OUTRA_CARTEIRA,
      'sem_vinculo_com_a_fazenda',
    ],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, string, string]>) {
    await t.step(`D-714 · ${nome} não ajusta o pasto: 403 ${codigo} e nada gravado`, async () => {
      const { funcao, cadastro } = ajustarComo(perfil);

      const { status, corpo } = await chamarFuncao(funcao, { ...AJUSTE_DA_BAIXADA, fazendaId });

      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo }] });
      assert.deepEqual(cadastro.parametrosGuardados(), []);
    });
  }

  await t.step('entrada inválida: 400 com o campo de cada problema, antes de chamar o caso de uso', async () => {
    const { funcao, cadastro } = ajustarComo(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, {
      ...AJUSTE_DA_BAIXADA,
      chave: 'repetir',
      forrageiraId: 'Braquiarão',
      justificativa: '  ',
      valores: { producaoPotencial: 9500, lotacao: 2 },
    });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [
        { codigo: 'campo_invalido', campo: 'chave', detalhe: 'invalid_format' },
        { codigo: 'campo_invalido', campo: 'forrageiraId', detalhe: 'invalid_format' },
        { codigo: 'campo_invalido', campo: 'justificativa', detalhe: 'too_small' },
        { codigo: 'campo_invalido', campo: 'valores', detalhe: 'unrecognized_keys' },
      ],
    });
    assert.deepEqual(cadastro.parametrosGuardados(), []);
  });

  await t.step('D-913 · forrageira fora dos padrões publicados: 422 forrageira_nao_encontrada', async () => {
    const { funcao, cadastro } = ajustarComo(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, { ...AJUSTE_DA_BAIXADA, forrageiraId: 'capim_inexistente' });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'forrageira_nao_encontrada' }] });
    assert.deepEqual(cadastro.parametrosGuardados(), []);
  });

  await t.step('ENG-090 · repetir com a mesma chave devolve a mesma resposta e grava uma vez só', async () => {
    const { funcao, cadastro } = ajustarComo(CONSULTOR_DA_FAZENDA);

    const primeira = await chamarFuncao(funcao, AJUSTE_DA_BAIXADA);
    const segunda = await chamarFuncao(funcao, AJUSTE_DA_BAIXADA);
    await chamarFuncao(funcao, { ...AJUSTE_DA_BAIXADA, chave: OUTRA_CHAVE });

    assert.deepEqual(segunda.corpo, primeira.corpo);
    assert.equal(cadastro.parametrosGuardados().length, 2);
  });

  await t.step(
    'ENG-090 · D-924 · a mesma chave com outro conteúdo: 409 chave_reutilizada, nunca 200 com o novo valor',
    async () => {
      const { funcao, cadastro } = ajustarComo(CONSULTOR_DA_FAZENDA);

      await chamarFuncao(funcao, AJUSTE_DA_BAIXADA);
      const { status, corpo } = await chamarFuncao(funcao, { ...AJUSTE_DA_BAIXADA, fracaoDaAreaEfetiva: 0.6 });

      assert.equal(status, 409);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'chave_reutilizada' }] });
      assert.deepEqual(
        cadastro.parametrosGuardados().map(({ fracaoDaAreaEfetiva }) => fracaoDaAreaEfetiva),
        [0.8],
      );
    },
  );

  await t.step('sem sessão: 401 e nada gravado', async () => {
    const { funcao, cadastro } = ajustarComo(CONSULTOR_DA_FAZENDA);

    const { status } = await chamarFuncao(funcao, AJUSTE_DA_BAIXADA, '');

    assert.equal(status, 401);
    assert.deepEqual(cadastro.parametrosGuardados(), []);
  });

  await t.step('banco fora do ar: 500 defeito_interno, sem detalhe na resposta', async () => {
    const { funcao, cadastro } = ajustarComo(CONSULTOR_DA_FAZENDA);
    cadastro.falharAoAcessar({ codigo: 'sem_conexao' });

    const { status, corpo } = await chamarFuncao(funcao, AJUSTE_DA_BAIXADA);

    assert.equal(status, 500);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'defeito_interno' }] });
  });
});
