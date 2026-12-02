import { describe, expect, it } from 'vitest';
import { SEM_PRECO } from '@central/dominio';
import {
  custoDoInsumoDaLinha,
  embalagemDaLinha,
  formulasVigentesDasLinhas,
  suplementoDaLinha,
} from './linhasDaNutricao';

describe('D-905 · ENG-037 · cadastro de nutrição da fazenda', () => {
  it('D-043 · suplemento sem consumo de referência fica sem consumo, sem número inventado', () => {
    expect(suplementoDaLinha({ id: 's1', nome: 'Proteinado', consumo_referencia_g: null })).toEqual({
      ok: true,
      valor: { id: 's1', nome: 'Proteinado', consumoDeReferencia: null },
    });
    expect(suplementoDaLinha({ id: 's1', nome: 'Proteinado', consumo_referencia_g: 80 })).toEqual({
      ok: true,
      valor: { id: 's1', nome: 'Proteinado', consumoDeReferencia: 80 },
    });
  });

  it('embalagem vira o peso do saco; peso zero é linha inválida', () => {
    expect(embalagemDaLinha({ suplemento_id: 's1', peso_kg: 30 })).toEqual({
      ok: true,
      valor: { suplementoId: 's1', pesoDoSaco: 30 },
    });
    expect(embalagemDaLinha({ suplemento_id: 's1', peso_kg: 0 }).ok).toBe(false);
  });

  it('insumo sem custo fica sem preço; com custo vira reais por kg', () => {
    expect(custoDoInsumoDaLinha({ id: 'i1', custo_kg: null })).toEqual({
      ok: true,
      valor: { insumoId: 'i1', custo: SEM_PRECO },
    });
    expect(custoDoInsumoDaLinha({ id: 'i1', custo_kg: 2.35 })).toEqual({
      ok: true,
      valor: { insumoId: 'i1', custo: 2.35 },
    });
  });
});

describe('D-084 · D-085 · fórmula vigente é a versão de maior número', () => {
  it('usa os ingredientes da última versão e ignora fórmula sem versão', () => {
    expect(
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
    ).toEqual({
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
    });
  });

  it('inclusão fora de 0 a 1 é linha inválida', () => {
    expect(
      formulasVigentesDasLinhas([
        {
          suplemento_id: 's1',
          formula_versao: [{ numero: 1, formula_ingrediente: [{ insumo_fazenda_id: 'i1', inclusao: 2 }] }],
        },
      ]).ok,
    ).toBe(false);
  });
});
