import assert from 'node:assert/strict';
import { SEM_PRECO } from '@central/dominio';
import {
  custoDoInsumoDaLinha,
  embalagemDaLinha,
  formulasVigentesDasLinhas,
  suplementoDaLinha,
} from './linhasDaNutricao.ts';

Deno.test('D-905 · ENG-037 · cadastro de nutrição da fazenda', async (t) => {
  await t.step('D-043 · suplemento sem consumo de referência fica sem consumo, sem número inventado', () => {
    assert.deepEqual(suplementoDaLinha({ id: 's1', nome: 'Mineral', consumo_referencia_g: null }), {
      ok: true,
      valor: { id: 's1', nome: 'Mineral', consumoDeReferencia: null },
    });
    assert.deepEqual(suplementoDaLinha({ id: 's1', nome: 'Mineral', consumo_referencia_g: 80 }), {
      ok: true,
      valor: { id: 's1', nome: 'Mineral', consumoDeReferencia: 80 },
    });
  });

  await t.step('embalagem vira o peso do saco; peso zero é linha inválida', () => {
    assert.deepEqual(embalagemDaLinha({ suplemento_id: 's1', peso_kg: 30 }), {
      ok: true,
      valor: { suplementoId: 's1', pesoDoSaco: 30 },
    });
    assert.equal(embalagemDaLinha({ suplemento_id: 's1', peso_kg: 0 }).ok, false);
  });

  await t.step('insumo sem custo fica sem preço; com custo vira reais por kg', () => {
    assert.deepEqual(custoDoInsumoDaLinha({ id: 'i1', custo_kg: null }), {
      ok: true,
      valor: { insumoId: 'i1', custo: SEM_PRECO },
    });
    assert.deepEqual(custoDoInsumoDaLinha({ id: 'i1', custo_kg: 2.35 }), {
      ok: true,
      valor: { insumoId: 'i1', custo: 2.35 },
    });
  });
});

Deno.test('D-084 · D-085 · fórmula vigente é a versão de maior número', async (t) => {
  await t.step('usa os ingredientes da última versão e ignora fórmula sem versão', () => {
    assert.deepEqual(
      formulasVigentesDasLinhas([
        {
          suplemento_id: 's1',
          formula_versao: [
            { numero: 1, formula_ingrediente: [{ insumo_fazenda_id: 'i1', inclusao: 1 }] },
            {
              numero: 2,
              formula_ingrediente: [
                { insumo_fazenda_id: 'i1', inclusao: 0.6 },
                { insumo_fazenda_id: 'i2', inclusao: 0.4 },
              ],
            },
          ],
        },
        { suplemento_id: 's2', formula_versao: [] },
      ]),
      {
        ok: true,
        valor: [
          {
            suplementoId: 's1',
            ingredientes: [
              { insumoId: 'i1', inclusao: 0.6 },
              { insumoId: 'i2', inclusao: 0.4 },
            ],
          },
        ],
      },
    );
  });

  await t.step('inclusão fora de 0 a 1 é linha inválida', () => {
    assert.equal(
      formulasVigentesDasLinhas([
        {
          suplemento_id: 's1',
          formula_versao: [{ numero: 1, formula_ingrediente: [{ insumo_fazenda_id: 'i1', inclusao: 2 }] }],
        },
      ]).ok,
      false,
    );
  });
});
