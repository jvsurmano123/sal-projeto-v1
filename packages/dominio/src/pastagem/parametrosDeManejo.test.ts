import { describe, expect, it } from 'vitest';
import { criarParametrosDeManejo, type ParametrosDeManejoInformados } from './parametrosDeManejo.ts';

const PADRAO_MAXIMA_DO_NUCLEO: ParametrosDeManejoInformados = {
  ofertaDeForragemNasAguas: 0.05,
  ofertaDeForragemNaSeca: 0.05,
  consumoDoPesoVivo: 0.025,
  faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
  mesDeInicioDasAguas: 11,
  materiaSecaDaSilagem: 0.33,
  toneladasDeSilagemPorHectare: 40,
};

describe('D-916 · D-912 · D-919 · spec 0006 (F-01, F-05) · ParametrosDeManejo do padrão Máxima', () => {
  it('aceita OF 5% nas águas e na seca, consumo 2,5% PV, faixas 1,00/1,10, águas em novembro e silagem 33% MS a 40 t/ha', () => {
    expect(criarParametrosDeManejo(PADRAO_MAXIMA_DO_NUCLEO)).toEqual({ ok: true, valor: PADRAO_MAXIMA_DO_NUCLEO });
  });

  it('aceita a OF das linhas-modelo da planilha (7,3% nas águas e 6,3% na seca)', () => {
    const outraRegiao = { ...PADRAO_MAXIMA_DO_NUCLEO, ofertaDeForragemNasAguas: 0.073, ofertaDeForragemNaSeca: 0.063 };

    expect(criarParametrosDeManejo(outraRegiao)).toEqual({ ok: true, valor: outraRegiao });
  });

  it.each<[string, keyof Omit<ParametrosDeManejoInformados, 'faixasDeLotacao'>, number]>([
    ['OF das águas zero, que dividiria por zero', 'ofertaDeForragemNasAguas', 0],
    ['OF das águas digitada como 5 em vez de 0,05', 'ofertaDeForragemNasAguas', 5],
    ['OF da seca negativa', 'ofertaDeForragemNaSeca', -0.05],
    ['consumo zero', 'consumoDoPesoVivo', 0],
    ['consumo NaN', 'consumoDoPesoVivo', Number.NaN],
    ['mês de início das águas 13', 'mesDeInicioDasAguas', 13],
    ['mês de início das águas zero', 'mesDeInicioDasAguas', 0],
    ['matéria seca da silagem zero', 'materiaSecaDaSilagem', 0],
    ['matéria seca da silagem digitada como 33', 'materiaSecaDaSilagem', 33],
    ['produtividade da silagem zero', 'toneladasDeSilagemPorHectare', 0],
    ['produtividade da silagem infinita', 'toneladasDeSilagemPorHectare', Number.POSITIVE_INFINITY],
  ])('recusa %s', (_caso, campo, informado) => {
    expect(criarParametrosDeManejo({ ...PADRAO_MAXIMA_DO_NUCLEO, [campo]: informado })).toEqual({
      ok: false,
      erro: { codigo: 'parametro_de_manejo_invalido', campo, informado },
    });
  });

  it('D-912 · recusa faixas em que o limite do amarelo é menor ou igual ao do verde', () => {
    const faixasInvertidas = { limiteDoVerde: 1.1, limiteDoAmarelo: 1 };

    expect(criarParametrosDeManejo({ ...PADRAO_MAXIMA_DO_NUCLEO, faixasDeLotacao: faixasInvertidas })).toEqual({
      ok: false,
      erro: { codigo: 'faixas_de_lotacao_invalidas', ...faixasInvertidas },
    });
  });
});
