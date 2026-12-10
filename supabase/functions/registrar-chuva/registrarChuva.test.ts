import assert from 'node:assert/strict';
import { esquemaDaChuvaRegistrada, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { CONSULTOR_SEM_VINCULO } from '../_compartilhado/testes/cadastroEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  GESTOR,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import {
  CHAVE,
  GRAVADA_EM,
  montarServidorDaPastagemExtraEmMemoria,
  OUTRA_CHAVE,
  PLUVIOMETRO_DA_FAZENDA,
} from '../_compartilhado/testes/pastagemExtraEmMemoria.ts';
import { definirRegistrarChuva } from './registrarChuva.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaChuvaRegistrada);

const CHUVA = {
  chave: CHAVE,
  fazendaId: FAZENDA_DA_CARTEIRA,
  dia: '2026-12-03',
  leituras: [{ pluviometroId: PLUVIOMETRO_DA_FAZENDA, milimetros: 4.5 }],
};

function montar(perfil: PerfilDeTeste) {
  const cenario = montarServidorDaPastagemExtraEmMemoria(perfil);
  return { ...cenario, funcao: definirRegistrarChuva(cenario.servidor) };
}

Deno.test('D-096 · ENG-103 · ENG-090 · registrar-chuva grava a leitura dos pluviômetros', async (t) => {
  await t.step('consultor com vínculo registra: 200 com o dia e o instante', async () => {
    const { funcao, chuvasRegistradas } = montar(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, CHUVA);

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: {
        fazendaId: FAZENDA_DA_CARTEIRA,
        dia: '2026-12-03',
        registradaEm: GRAVADA_EM,
      },
    });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.equal(chuvasRegistradas().length, 1);
  });

  for (const [nome, perfil, fazendaId] of [
    ['gestor sem vínculo', GESTOR, FAZENDA_DA_CARTEIRA],
    ['consultor sem vínculo', CONSULTOR_SEM_VINCULO, FAZENDA_DA_CARTEIRA],
    ['consultor em fazenda de outra carteira', CONSULTOR_DA_FAZENDA, FAZENDA_DE_OUTRA_CARTEIRA],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, string]>) {
    await t.step(`D-715 · ${nome} não registra chuva: 403 e nada gravado`, async () => {
      const { funcao, chuvasRegistradas } = montar(perfil);

      const { status, corpo } = await chamarFuncao(funcao, { ...CHUVA, fazendaId });

      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_vinculo_com_a_fazenda' }] });
      assert.deepEqual(chuvasRegistradas(), []);
    });
  }

  await t.step('D-096 · chuva negativa: 400 com o campo da leitura e nada gravado', async () => {
    const { funcao, chuvasRegistradas } = montar(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, {
      ...CHUVA,
      leituras: [{ pluviometroId: PLUVIOMETRO_DA_FAZENDA, milimetros: -1 }],
    });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'campo_invalido', campo: 'leituras.0.milimetros', detalhe: 'too_small' }],
    });
    assert.deepEqual(chuvasRegistradas(), []);
  });

  await t.step('revisão do E7 · acima de 500 mm no dia: 422 chuva_invalida nas leituras e nada gravado', async () => {
    const { funcao, chuvasRegistradas } = montar(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, {
      ...CHUVA,
      leituras: [{ pluviometroId: PLUVIOMETRO_DA_FAZENDA, milimetros: 501 }],
    });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'chuva_invalida', campo: 'leituras' }] });
    assert.deepEqual(chuvasRegistradas(), []);
  });

  await t.step('D-096 · chuva sem leitura: 400 com o campo e nada gravado', async () => {
    const { funcao, chuvasRegistradas } = montar(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, { ...CHUVA, leituras: [] });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'campo_invalido', campo: 'leituras', detalhe: 'too_small' }],
    });
    assert.deepEqual(chuvasRegistradas(), []);
  });

  await t.step('ENG-090 · repetir com a mesma chave devolve a mesma resposta e grava uma vez só', async () => {
    const { funcao, chuvasRegistradas } = montar(CONSULTOR_DA_FAZENDA);

    const primeira = await chamarFuncao(funcao, CHUVA);
    const segunda = await chamarFuncao(funcao, CHUVA);
    await chamarFuncao(funcao, { ...CHUVA, chave: OUTRA_CHAVE, dia: '2026-12-04' });

    assert.deepEqual(segunda.corpo, primeira.corpo);
    assert.deepEqual(
      chuvasRegistradas().map(({ dia }) => dia),
      ['2026-12-03', '2026-12-04'],
    );
  });

  await t.step('ENG-090 · a mesma chave com outro dia: 409 chave_reutilizada e nada novo gravado', async () => {
    const { funcao, chuvasRegistradas } = montar(CONSULTOR_DA_FAZENDA);

    await chamarFuncao(funcao, CHUVA);
    const { status, corpo } = await chamarFuncao(funcao, { ...CHUVA, dia: '2026-12-05' });

    assert.equal(status, 409);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'chave_reutilizada' }] });
    assert.deepEqual(
      chuvasRegistradas().map(({ dia }) => dia),
      ['2026-12-03'],
    );
  });

  await t.step('sem sessão: 401 e nada gravado', async () => {
    const { funcao, chuvasRegistradas } = montar(CONSULTOR_DA_FAZENDA);

    const { status } = await chamarFuncao(funcao, CHUVA, '');

    assert.equal(status, 401);
    assert.deepEqual(chuvasRegistradas(), []);
  });
});
