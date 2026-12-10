import { describe, expect, it } from 'vitest';
import {
  parametrosDoPastoDaLinha,
  pastosDasLinhas,
  vedacaoDaLinha,
  type LinhaDoParametroDoPasto,
} from './linhasDaPastagem';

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

describe('ENG-037 · linha do pasto vira PastoDaFazenda', () => {
  it('converte área oficial em hectares e mantém retiro e nome', () => {
    expect(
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
    ).toEqual({
      ok: true,
      valor: [
        {
          pastoId: 'pasto-1',
          nome: 'Jatobá',
          retiroId: 'retiro-1',
          areaFormada: 12.5,
          areaOficial: 12.5,
          areaCalculada: null,
          valeACalculada: false,
        },
      ],
    });
  });

  it('D-043 · pasto sem área oficial fica fora da conta da lotação, sem área inventada', () => {
    expect(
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
    ).toEqual({
      ok: true,
      valor: [],
    });
  });

  it('D-204 · usa a calculada quando ela vale e a oficial quando o consultor informou', () => {
    expect(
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
    ).toEqual({
      ok: true,
      valor: [
        {
          pastoId: 'pasto-1',
          nome: 'Jatobá',
          retiroId: 'retiro-1',
          areaFormada: 118.5,
          areaOficial: 120,
          areaCalculada: 118.5,
          valeACalculada: true,
        },
      ],
    });
    expect(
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
    ).toEqual({
      ok: true,
      valor: [
        {
          pastoId: 'pasto-1',
          nome: 'Jatobá',
          retiroId: 'retiro-1',
          areaFormada: 120,
          areaOficial: 120,
          areaCalculada: 118.5,
          valeACalculada: false,
        },
      ],
    });
  });

  it('área zero ou negativa é linha inválida', () => {
    expect(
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
    ).toEqual({
      ok: false,
      erro: { codigo: 'linha_invalida' },
    });
  });
});

describe('D-913 · ENG-037 · parâmetros do pasto', () => {
  it('a forrageira é identificada pelo código, estável entre versões do padrão (D-047)', () => {
    expect(parametrosDoPastoDaLinha(PARAMETRO_SEM_AJUSTE)).toEqual({
      ok: true,
      valor: { pastoId: 'pasto-1', forrageiraId: 'braquiarao', fracaoDeAreaEfetiva: 0.8, fracaoDeProducaoEfetiva: 1 },
    });
  });

  it('D-048 · valores locais com justificativa viram o ajuste local do pasto, só com os campos informados', () => {
    const resultado = parametrosDoPastoDaLinha({
      ...PARAMETRO_SEM_AJUSTE,
      producao_potencial_kg_ms_ha: 9500,
      diferimento_kg_ms_ha: 4000,
      oferta_forragem_seca: 0.04,
      justificativa: 'Baixada úmida',
    });

    expect(resultado.ok && resultado.valor.ajuste).toEqual({
      justificativa: 'Baixada úmida',
      valores: { producaoPotencial: 9500, diferimento: 4000, ofertaDeForragemNaSeca: 0.04 },
    });
  });

  it('sem forrageira ou com AEE fora de 0 a 1 é linha inválida', () => {
    expect(parametrosDoPastoDaLinha({ ...PARAMETRO_SEM_AJUSTE, forrageira: null }).ok).toBe(false);
    expect(parametrosDoPastoDaLinha({ ...PARAMETRO_SEM_AJUSTE, aee_fracao: 1.2 }).ok).toBe(false);
  });
});

describe('D-331 · D-917 · período de vedação', () => {
  it('converte início e fim em dias da fazenda', () => {
    expect(vedacaoDaLinha({ pasto_id: 'pasto-1', inicio: '2026-07-01', fim: '2026-10-31' })).toEqual({
      ok: true,
      valor: { pastoId: 'pasto-1', vedacao: { inicio: '2026-07-01', fim: '2026-10-31' } },
    });
  });

  it('fim antes do início ou data inválida é linha inválida', () => {
    expect(vedacaoDaLinha({ pasto_id: 'pasto-1', inicio: '2026-10-31', fim: '2026-07-01' }).ok).toBe(false);
    expect(vedacaoDaLinha({ pasto_id: 'pasto-1', inicio: 'ontem', fim: '2026-07-01' }).ok).toBe(false);
  });
});
