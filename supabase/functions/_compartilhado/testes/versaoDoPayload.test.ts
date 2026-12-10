import assert from 'node:assert/strict';
import {
  converterParaAVersaoAtual,
  esquemaDoLancamentoDoCampo,
  esquemaDoLancamentoNaVersao,
  EXEMPLOS_POR_VERSAO,
  versaoDoPayload,
} from '@central/contratos';

Deno.test('ENG-093 · D-896 · D-897 · evento de formato antigo é validado na versão dele e convertido', async (t) => {
  await t.step('cada versão suportada tem o esquema e o exemplo salvo é aceito', () => {
    for (const versao of [1, 2, 3] as const) {
      const esquema = esquemaDoLancamentoNaVersao(versao);
      assert.ok(esquema !== undefined);
      assert.equal(esquema.safeParse(EXEMPLOS_POR_VERSAO[versao]).success, true);
      assert.equal(versaoDoPayload(EXEMPLOS_POR_VERSAO[versao]), versao);
    }
  });

  await t.step('v2 com suplemento e suplementoId juntos é recusada', () => {
    const base = EXEMPLOS_POR_VERSAO[2];
    const misturada = { ...base, payload: { ...base.payload, suplementoId: base.payload.suplemento } };
    assert.equal(esquemaDoLancamentoNaVersao(2)?.safeParse(misturada).success, false);
  });

  await t.step('v1 antiga com chave a mais (modo) ou inventada é recusada', () => {
    const base = EXEMPLOS_POR_VERSAO[1];
    assert.equal(
      esquemaDoLancamentoNaVersao(1)?.safeParse({ ...base, payload: { ...base.payload, modo: 'hoje' } }).success,
      false,
    );
    assert.equal(
      esquemaDoLancamentoNaVersao(1)?.safeParse({ ...base, payload: { ...base.payload, chaveInventada: 1 } }).success,
      false,
    );
  });

  await t.step('v1 antiga misturada com suplementoId é recusada', () => {
    const base = EXEMPLOS_POR_VERSAO[1];
    const misturada = { ...base, payload: { ...base.payload, suplementoId: base.payload.suplemento } };
    assert.equal(esquemaDoLancamentoNaVersao(1)?.safeParse(misturada).success, false);
  });

  await t.step('o esquema atual recusa o formato antigo — é o defeito que a conversão evita', () => {
    assert.equal(esquemaDoLancamentoDoCampo.safeParse(EXEMPLOS_POR_VERSAO[1]).success, false);
    assert.equal(esquemaDoLancamentoDoCampo.safeParse(EXEMPLOS_POR_VERSAO[2]).success, false);
  });

  await t.step('a versão 1 vira a atual com o suplemento renomeado, modo de hoje e sem detalhes', () => {
    const lido = esquemaDoLancamentoNaVersao(1)?.safeParse(EXEMPLOS_POR_VERSAO[1]);
    assert.ok(lido !== undefined && lido.success);
    assert.deepEqual(converterParaAVersaoAtual(lido.data), {
      ...EXEMPLOS_POR_VERSAO[1],
      payloadVersao: 3,
      payload: {
        cochoId: EXEMPLOS_POR_VERSAO[1].payload.cochoId,
        loteId: EXEMPLOS_POR_VERSAO[1].payload.loteId,
        suplementoId: EXEMPLOS_POR_VERSAO[1].payload.suplemento,
        sacos: 7,
        instrucaoSacos: 9,
        modo: 'hoje',
        detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
      },
    });
  });

  await t.step('a versão 2 leva o modo e transforma os problemas do cocho nos campos atuais', () => {
    const lido = esquemaDoLancamentoNaVersao(2)?.safeParse(EXEMPLOS_POR_VERSAO[2]);
    assert.ok(lido !== undefined && lido.success);
    assert.deepEqual(converterParaAVersaoAtual(lido.data), {
      ...EXEMPLOS_POR_VERSAO[2],
      payloadVersao: 3,
      payload: {
        cochoId: EXEMPLOS_POR_VERSAO[2].payload.cochoId,
        loteId: EXEMPLOS_POR_VERSAO[2].payload.loteId,
        suplementoId: EXEMPLOS_POR_VERSAO[2].payload.suplemento,
        sacos: 7,
        instrucaoSacos: 9,
        modo: 'hoje',
        detalhes: {
          cochoRuim: false,
          reservatorio: { sacosAntes: 2, sacosColocados: 1 },
          observacao: null,
          local: null,
        },
      },
    });
  });

  await t.step('versão futura não tem esquema e a conversão devolve payload_versao_desconhecida', () => {
    assert.equal(esquemaDoLancamentoNaVersao(4), undefined);
    assert.deepEqual(converterParaAVersaoAtual({ ...EXEMPLOS_POR_VERSAO[3], payloadVersao: 4 }), {
      codigo: 'payload_versao_desconhecida',
      versao: 4,
    });
  });
});
