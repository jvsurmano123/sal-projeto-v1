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
        { id: 'pasto-1', nome: 'Jatobá', retiro_id: 'retiro-1', area_oficial_ha: 12.5, area_calculada_ha: null },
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
          origemDaArea: 'oficial',
        },
      ],
    });
  });

  it('D-043 · pasto sem área oficial fica fora da conta da lotação, sem área inventada', () => {
    expect(
      pastosDasLinhas([
        { id: 'pasto-1', nome: 'Sem área', retiro_id: 'retiro-1', area_oficial_ha: null, area_calculada_ha: null },
      ]),
    ).toEqual({
      ok: true,
      valor: [],
    });
  });

  it('D-204 · sem área oficial, a calculada do polígono vale e fica registrado que é a calculada', () => {
    expect(
      pastosDasLinhas([
        { id: 'pasto-1', nome: 'Polígono', retiro_id: 'retiro-1', area_oficial_ha: null, area_calculada_ha: 8.25 },
      ]),
    ).toEqual({
      ok: true,
      valor: [
        {
          pastoId: 'pasto-1',
          nome: 'Polígono',
          retiroId: 'retiro-1',
          areaFormada: 8.25,
          areaOficial: null,
          areaCalculada: 8.25,
          origemDaArea: 'calculada',
        },
      ],
    });
  });

  it('D-204 · com oficial e calculada, a oficial vale', () => {
    const convertido = pastosDasLinhas([
      { id: 'pasto-1', nome: 'Duas áreas', retiro_id: 'retiro-1', area_oficial_ha: 12.5, area_calculada_ha: 12.8 },
    ]);

    expect(convertido.ok && convertido.valor[0]).toMatchObject({ areaFormada: 12.5, origemDaArea: 'oficial' });
  });

  it('área zero ou negativa é linha inválida', () => {
    expect(
      pastosDasLinhas([
        { id: 'pasto-1', nome: 'Zerado', retiro_id: 'retiro-1', area_oficial_ha: 0, area_calculada_ha: null },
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
