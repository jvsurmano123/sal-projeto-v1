import assert from 'node:assert/strict';
import { esquemaDaVedacaoPlanejadaGravada, esquemaDeRespostaDaFuncao } from '@central/contratos';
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
  PASTO_DA_FAZENDA,
} from '../_compartilhado/testes/pastagemExtraEmMemoria.ts';
import { definirGuardarVedacaoPlanejada } from './guardarVedacaoPlanejada.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaVedacaoPlanejadaGravada);

const VEDACAO = {
  chave: CHAVE,
  fazendaId: FAZENDA_DA_CARTEIRA,
  pastoId: PASTO_DA_FAZENDA,
  inicio: '2026-12-01',
  fim: '2027-03-31',
  motivo: 'vedacao',
};

function montar(perfil: PerfilDeTeste) {
  const cenario = montarServidorDaPastagemExtraEmMemoria(perfil);
  return { ...cenario, funcao: definirGuardarVedacaoPlanejada(cenario.servidor) };
}

Deno.test('D-953 · ENG-103 · ENG-090 · guardar-vedacao-planejada grava o período planejado do pasto', async (t) => {
  await t.step('consultor com vínculo grava: 200 com o período, o motivo e o instante', async () => {
    const { funcao, vedacoesGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, VEDACAO);

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: {
        fazendaId: FAZENDA_DA_CARTEIRA,
        pastoId: PASTO_DA_FAZENDA,
        inicio: '2026-12-01',
        fim: '2027-03-31',
        motivo: 'vedacao',
        gravadaEm: GRAVADA_EM,
      },
    });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.equal(vedacoesGuardadas().length, 1);
  });

  for (const [nome, perfil, fazendaId] of [
    ['gestor sem vínculo', GESTOR, FAZENDA_DA_CARTEIRA],
    ['consultor sem vínculo', CONSULTOR_SEM_VINCULO, FAZENDA_DA_CARTEIRA],
    ['consultor em fazenda de outra carteira', CONSULTOR_DA_FAZENDA, FAZENDA_DE_OUTRA_CARTEIRA],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, string]>) {
    await t.step(`D-715 · ${nome} não planeja a vedação: 403 e nada gravado`, async () => {
      const { funcao, vedacoesGuardadas } = montar(perfil);

      const { status, corpo } = await chamarFuncao(funcao, { ...VEDACAO, fazendaId });

      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_vinculo_com_a_fazenda' }] });
      assert.deepEqual(vedacoesGuardadas(), []);
    });
  }

  await t.step('D-953 · fim antes do início: 422 vedacao_planejada_invalida no fim e nada gravado', async () => {
    const { funcao, vedacoesGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, { ...VEDACAO, inicio: '2027-03-31', fim: '2026-12-01' });

    assert.equal(status, 422);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'vedacao_planejada_invalida', campo: 'fim' }],
    });
    assert.deepEqual(vedacoesGuardadas(), []);
  });

  await t.step('D-953 · motivo desconhecido: 400 com o campo e nada gravado', async () => {
    const { funcao, vedacoesGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, { ...VEDACAO, motivo: 'descanso' });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'campo_invalido', campo: 'motivo', detalhe: 'invalid_value' }],
    });
    assert.deepEqual(vedacoesGuardadas(), []);
  });

  await t.step('ENG-090 · repetir com a mesma chave devolve a mesma resposta e grava uma vez só', async () => {
    const { funcao, vedacoesGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    const primeira = await chamarFuncao(funcao, VEDACAO);
    const segunda = await chamarFuncao(funcao, VEDACAO);
    await chamarFuncao(funcao, { ...VEDACAO, chave: OUTRA_CHAVE, inicio: '2027-04-01', fim: '2027-06-30' });

    assert.deepEqual(segunda.corpo, primeira.corpo);
    assert.deepEqual(
      vedacoesGuardadas().map(({ inicio }) => inicio),
      ['2026-12-01', '2027-04-01'],
    );
  });

  await t.step('ENG-090 · a mesma chave com outro período: 409 chave_reutilizada e nada novo gravado', async () => {
    const { funcao, vedacoesGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    await chamarFuncao(funcao, VEDACAO);
    const { status, corpo } = await chamarFuncao(funcao, { ...VEDACAO, fim: '2027-04-30' });

    assert.equal(status, 409);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'chave_reutilizada' }] });
    assert.deepEqual(
      vedacoesGuardadas().map(({ fim }) => fim),
      ['2027-03-31'],
    );
  });

  await t.step('sem sessão: 401 e nada gravado', async () => {
    const { funcao, vedacoesGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    const { status } = await chamarFuncao(funcao, VEDACAO, '');

    assert.equal(status, 401);
    assert.deepEqual(vedacoesGuardadas(), []);
  });
});
