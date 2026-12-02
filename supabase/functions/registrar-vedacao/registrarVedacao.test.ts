import assert from 'node:assert/strict';
import { esquemaDaVedacaoRegistrada, esquemaDeRespostaDaFuncao } from '@central/contratos';
import {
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
import { definirRegistrarVedacao } from './registrarVedacao.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaVedacaoRegistrada);

const VEDACAO_DA_SECA = {
  chave: CHAVE,
  fazendaId: FAZENDA_DA_CARTEIRA,
  pastoId: PASTO_DA_FAZENDA,
  inicio: '2027-02-01',
  fim: '2027-06-30',
  motivo: 'vedacao',
};

function registrarComo(perfil: PerfilDeTeste) {
  const cenario = montarServidorDoCadastroEmMemoria(perfil);
  return { ...cenario, funcao: definirRegistrarVedacao(cenario.servidor) };
}

Deno.test('D-917 · D-331 · D-216 · ENG-103 · issue 342 · registrar-vedacao grava o período do pasto', async (t) => {
  await t.step('consultor com vínculo registra: 200 com o período, o motivo, o autor e o instante', async () => {
    const { funcao, cadastro } = registrarComo(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, VEDACAO_DA_SECA);

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: {
        fazendaId: FAZENDA_DA_CARTEIRA,
        pastoId: PASTO_DA_FAZENDA,
        inicio: '2027-02-01',
        fim: '2027-06-30',
        motivo: 'vedacao',
        autorId: USUARIO_DE_TESTE.id,
        registradaEm: '2027-01-10T16:00:00.000Z',
      },
    });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.equal(cadastro.vedacoesGuardadas().length, 1);
  });

  for (const [nome, perfil, fazendaId] of [
    ['gestor sem vínculo', GESTOR, FAZENDA_DA_CARTEIRA],
    ['consultor sem vínculo', CONSULTOR_SEM_VINCULO, FAZENDA_DA_CARTEIRA],
    ['consultor em fazenda de outra carteira', CONSULTOR_DA_FAZENDA, FAZENDA_DE_OUTRA_CARTEIRA],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, string]>) {
    await t.step(`D-714 · ${nome} não registra vedação: 403 e nada gravado`, async () => {
      const { funcao, cadastro } = registrarComo(perfil);

      const { status, corpo } = await chamarFuncao(funcao, { ...VEDACAO_DA_SECA, fazendaId });

      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_vinculo_com_a_fazenda' }] });
      assert.deepEqual(cadastro.vedacoesGuardadas(), []);
    });
  }

  await t.step('entrada inválida: 400 com o campo de cada problema', async () => {
    const { funcao } = registrarComo(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, {
      ...VEDACAO_DA_SECA,
      pastoId: 'pasto-17',
      inicio: '01/02/2027',
      motivo: 'descanso',
    });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [
        { codigo: 'campo_invalido', campo: 'pastoId', detalhe: 'invalid_format' },
        { codigo: 'campo_invalido', campo: 'inicio', detalhe: 'invalid_format' },
        { codigo: 'campo_invalido', campo: 'motivo', detalhe: 'invalid_value' },
      ],
    });
  });

  await t.step('D-917 · fim antes do início: 422 vedacao_com_fim_antes_do_inicio e nada gravado', async () => {
    const { funcao, cadastro } = registrarComo(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, { ...VEDACAO_DA_SECA, fim: '2027-01-31' });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'vedacao_com_fim_antes_do_inicio' }] });
    assert.deepEqual(cadastro.vedacoesGuardadas(), []);
  });

  await t.step('pasto de outra fazenda: 422 pasto_nao_encontrado', async () => {
    const { funcao } = registrarComo(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, {
      ...VEDACAO_DA_SECA,
      pastoId: '0190f3a2-7c4e-7a10-9b1d-0000000000a9',
    });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'pasto_nao_encontrado' }] });
  });

  await t.step('ENG-090 · repetir com a mesma chave devolve a mesma resposta e grava uma vez só', async () => {
    const { funcao, cadastro } = registrarComo(CONSULTOR_DA_FAZENDA);

    const primeira = await chamarFuncao(funcao, VEDACAO_DA_SECA);
    const segunda = await chamarFuncao(funcao, VEDACAO_DA_SECA);
    await chamarFuncao(funcao, {
      ...VEDACAO_DA_SECA,
      chave: OUTRA_CHAVE,
      inicio: '2027-07-01',
      fim: '2027-09-30',
      motivo: 'reforma',
    });

    assert.deepEqual(segunda.corpo, primeira.corpo);
    assert.deepEqual(
      cadastro.vedacoesGuardadas().map(({ motivo }) => motivo),
      ['vedacao', 'reforma'],
    );
  });

  await t.step(
    'ENG-090 · D-924 · a mesma chave com outro período: 409 chave_reutilizada e nada novo gravado',
    async () => {
      const { funcao, cadastro } = registrarComo(CONSULTOR_DA_FAZENDA);

      await chamarFuncao(funcao, VEDACAO_DA_SECA);
      const { status, corpo } = await chamarFuncao(funcao, { ...VEDACAO_DA_SECA, fim: '2027-08-31' });

      assert.equal(status, 409);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'chave_reutilizada' }] });
      assert.deepEqual(
        cadastro.vedacoesGuardadas().map(({ vedacao }) => vedacao.fim),
        ['2027-06-30'],
      );
    },
  );

  await t.step('D-331 · D-924 · vedação que se sobrepõe a outra do mesmo pasto: 422 vedacao_sobreposta', async () => {
    const { funcao, cadastro } = registrarComo(CONSULTOR_DA_FAZENDA);

    await chamarFuncao(funcao, VEDACAO_DA_SECA);
    const { status, corpo } = await chamarFuncao(funcao, {
      ...VEDACAO_DA_SECA,
      chave: OUTRA_CHAVE,
      inicio: '2027-06-01',
      fim: '2027-08-31',
    });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'vedacao_sobreposta' }] });
    assert.equal(cadastro.vedacoesGuardadas().length, 1);
  });

  await t.step('sem sessão: 401 e nada gravado', async () => {
    const { funcao, cadastro } = registrarComo(CONSULTOR_DA_FAZENDA);

    const { status } = await chamarFuncao(funcao, VEDACAO_DA_SECA, '');

    assert.equal(status, 401);
    assert.deepEqual(cadastro.vedacoesGuardadas(), []);
  });
});
