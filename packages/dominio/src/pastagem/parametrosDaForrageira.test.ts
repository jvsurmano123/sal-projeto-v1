import { describe, expect, it } from 'vitest';
import { criarParametrosDaForrageira, type ParametrosDaForrageiraInformados } from './parametrosDaForrageira.ts';

const BRAQUIARAO_DA_SPEC_0005: ParametrosDaForrageiraInformados = {
  producaoPotencial: 11000,
  diferimento: 6500,
  densidadeEmKgMsPorCm: 90,
  diasDeSafra: 150,
  alturas: { entradaEmCm: 45, saidaEmCm: 25 },
};

describe('D-913 · spec 0005 (4.1, 4.2) · ParametrosDaForrageira da tabela padrão Máxima', () => {
  it('aceita o braquiarão da planilha: 11.000 kg MS/ha, diferimento 6.500, 90 kg MS/cm, 150 dias de safra, 45/25 cm', () => {
    expect(criarParametrosDaForrageira(BRAQUIARAO_DA_SPEC_0005)).toEqual({
      ok: true,
      valor: BRAQUIARAO_DA_SPEC_0005,
    });
  });

  it('aceita forrageira sem altura de entrada e saída (angola e misturas, spec 0005 4.1)', () => {
    const angola = { ...BRAQUIARAO_DA_SPEC_0005, alturas: 'sem_altura' } as const;

    expect(criarParametrosDaForrageira(angola)).toEqual({ ok: true, valor: angola });
  });

  it('aceita diferimento zero e diferimento igual à produção potencial (limites)', () => {
    expect(criarParametrosDaForrageira({ ...BRAQUIARAO_DA_SPEC_0005, diferimento: 0 }).ok).toBe(true);
    expect(criarParametrosDaForrageira({ ...BRAQUIARAO_DA_SPEC_0005, diferimento: 11000 }).ok).toBe(true);
  });

  it('aceita de 1 a 364 dias de safra, para sobrar pelo menos um dia de seca', () => {
    expect(criarParametrosDaForrageira({ ...BRAQUIARAO_DA_SPEC_0005, diasDeSafra: 1 }).ok).toBe(true);
    expect(criarParametrosDaForrageira({ ...BRAQUIARAO_DA_SPEC_0005, diasDeSafra: 364 }).ok).toBe(true);
  });

  it.each<[string, keyof Omit<ParametrosDaForrageiraInformados, 'alturas'>, number]>([
    ['produção potencial zero', 'producaoPotencial', 0],
    ['produção potencial NaN', 'producaoPotencial', Number.NaN],
    ['diferimento negativo', 'diferimento', -1],
    ['densidade zero', 'densidadeEmKgMsPorCm', 0],
    ['zero dia de safra', 'diasDeSafra', 0],
    ['365 dias de safra, sem seca', 'diasDeSafra', 365],
    ['dias de safra fracionados', 'diasDeSafra', 150.5],
  ])('recusa %s', (_caso, campo, informado) => {
    expect(criarParametrosDaForrageira({ ...BRAQUIARAO_DA_SPEC_0005, [campo]: informado })).toEqual({
      ok: false,
      erro: { codigo: 'parametro_da_forrageira_invalido', campo, informado },
    });
  });

  it('recusa diferimento acima da produção potencial: o suporte das águas ficaria negativo', () => {
    expect(criarParametrosDaForrageira({ ...BRAQUIARAO_DA_SPEC_0005, diferimento: 11000.01 })).toEqual({
      ok: false,
      erro: { codigo: 'diferimento_acima_da_producao_potencial', diferimento: 11000.01, producaoPotencial: 11000 },
    });
  });

  it.each([
    ['entrada igual à saída', { entradaEmCm: 25, saidaEmCm: 25 }],
    ['entrada abaixo da saída', { entradaEmCm: 20, saidaEmCm: 25 }],
    ['saída zero', { entradaEmCm: 45, saidaEmCm: 0 }],
    ['entrada infinita', { entradaEmCm: Number.POSITIVE_INFINITY, saidaEmCm: 25 }],
  ])('recusa alturas com %s', (_caso, alturas) => {
    expect(criarParametrosDaForrageira({ ...BRAQUIARAO_DA_SPEC_0005, alturas })).toEqual({
      ok: false,
      erro: { codigo: 'alturas_de_manejo_invalidas', ...alturas },
    });
  });
});
