import assert from 'node:assert/strict';
import {
  parametrosDoPastoDaLinha,
  pastosDasLinhas,
  vedacaoDaLinha,
  type LinhaDoParametroDoPasto,
} from './linhasDaPastagem.ts';

const PARAMETRO_SEM_AJUSTE: LinhaDoParametroDoPasto = {
  pasto_id: 'pasto-1',
  aee_fracao: 0.8,
  producao_potencial_kg_ms_ha: null,
  diferimento_kg_ms_ha: null,
  oferta_forragem_aguas: null,
  oferta_forragem_seca: null,
  justificativa: null,
  forrageira: { codigo: 'braquiarao' },
};

Deno.test('ENG-037 · linha do pasto vira PastoDaFazenda', async (t) => {
  await t.step('converte área oficial em hectares e mantém retiro e nome', () => {
    assert.deepEqual(
      pastosDasLinhas([
        {
          id: 'pasto-1',
          nome: 'Jatobá',
          retiro_id: 'retiro-1',
          area_oficial_ha: 12.5,
          area_calculada_ha: null,
          vale_a_calculada: false,
        },
      ]),
      {
        ok: true,
        valor: [{ pastoId: 'pasto-1', nome: 'Jatobá', retiroId: 'retiro-1', areaFormada: 12.5 }],
      },
    );
  });

  await t.step('D-043 · pasto sem área oficial fica fora da conta da lotação, sem área inventada', () => {
    assert.deepEqual(
      pastosDasLinhas([
        {
          id: 'pasto-1',
          nome: 'Sem área',
          retiro_id: 'retiro-1',
          area_oficial_ha: null,
          area_calculada_ha: null,
          vale_a_calculada: false,
        },
      ]),
      {
        ok: true,
        valor: [],
      },
    );
  });

  await t.step('D-204 · usa a calculada quando ela vale e a oficial quando o consultor informou', () => {
    assert.deepEqual(
      pastosDasLinhas([
        {
          id: 'pasto-1',
          nome: 'Jatobá',
          retiro_id: 'retiro-1',
          area_oficial_ha: 120,
          area_calculada_ha: 118.5,
          vale_a_calculada: true,
        },
      ]),
      { ok: true, valor: [{ pastoId: 'pasto-1', nome: 'Jatobá', retiroId: 'retiro-1', areaFormada: 118.5 }] },
    );
    assert.deepEqual(
      pastosDasLinhas([
        {
          id: 'pasto-1',
          nome: 'Jatobá',
          retiro_id: 'retiro-1',
          area_oficial_ha: 120,
          area_calculada_ha: 118.5,
          vale_a_calculada: false,
        },
      ]),
      { ok: true, valor: [{ pastoId: 'pasto-1', nome: 'Jatobá', retiroId: 'retiro-1', areaFormada: 120 }] },
    );
  });

  await t.step('área zero ou negativa é linha inválida', () => {
    assert.deepEqual(
      pastosDasLinhas([
        {
          id: 'pasto-1',
          nome: 'Zerado',
          retiro_id: 'retiro-1',
          area_oficial_ha: 0,
          area_calculada_ha: null,
          vale_a_calculada: false,
        },
      ]),
      {
        ok: false,
        erro: { codigo: 'linha_invalida' },
      },
    );
  });
});

Deno.test('D-913 · ENG-037 · parâmetros do pasto', async (t) => {
  await t.step('a forrageira é identificada pelo código, estável entre versões do padrão (D-047)', () => {
    assert.deepEqual(parametrosDoPastoDaLinha(PARAMETRO_SEM_AJUSTE), {
      ok: true,
      valor: { pastoId: 'pasto-1', forrageiraId: 'braquiarao', fracaoDeAreaEfetiva: 0.8, fracaoDeProducaoEfetiva: 1 },
    });
  });

  await t.step(
    'D-048 · valores locais com justificativa viram o ajuste local do pasto, só com os campos informados',
    () => {
      const resultado = parametrosDoPastoDaLinha({
        ...PARAMETRO_SEM_AJUSTE,
        producao_potencial_kg_ms_ha: 9500,
        diferimento_kg_ms_ha: 4000,
        oferta_forragem_seca: 0.04,
        justificativa: 'Baixada úmida',
      });

      assert.deepEqual(resultado.ok && resultado.valor.ajuste, {
        justificativa: 'Baixada úmida',
        valores: { producaoPotencial: 9500, diferimento: 4000, ofertaDeForragemNaSeca: 0.04 },
      });
    },
  );

  await t.step('sem forrageira ou com AEE fora de 0 a 1 é linha inválida', () => {
    assert.equal(parametrosDoPastoDaLinha({ ...PARAMETRO_SEM_AJUSTE, forrageira: null }).ok, false);
    assert.equal(parametrosDoPastoDaLinha({ ...PARAMETRO_SEM_AJUSTE, aee_fracao: 1.2 }).ok, false);
  });
});

Deno.test('D-331 · D-917 · período de vedação', async (t) => {
  await t.step('converte início e fim em dias da fazenda', () => {
    assert.deepEqual(vedacaoDaLinha({ pasto_id: 'pasto-1', inicio: '2026-07-01', fim: '2026-10-31' }), {
      ok: true,
      valor: { pastoId: 'pasto-1', vedacao: { inicio: '2026-07-01', fim: '2026-10-31' } },
    });
  });

  await t.step('fim antes do início ou data inválida é linha inválida', () => {
    assert.equal(vedacaoDaLinha({ pasto_id: 'pasto-1', inicio: '2026-10-31', fim: '2026-07-01' }).ok, false);
    assert.equal(vedacaoDaLinha({ pasto_id: 'pasto-1', inicio: 'ontem', fim: '2026-07-01' }).ok, false);
  });
});
