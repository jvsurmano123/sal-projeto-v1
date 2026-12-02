import { describe, expect, it } from 'vitest';
import { kgPvPorHaDeTeste } from '../testes/index.ts';
import { CASAS_DECIMAIS_DOS_CASOS_DOURADOS, FAIXAS_DE_LOTACAO_DA_PLANILHA } from '../testes/pastosDosCasosDourados.ts';
import { classificarLotacao, relacaoCargaSuporte } from './classificacaoDeLotacao.ts';
import { criarFaixasDeLotacao } from './faixasDeLotacao.ts';

const DENTRO_DO_SUPORTE = { faixa: 'verde', situacao: 'dentro_do_suporte' } as const;
const ATENCAO = { faixa: 'amarelo', situacao: 'atencao' } as const;
const ACIMA_DO_SUPORTE = { faixa: 'vermelho', situacao: 'acima_do_suporte' } as const;

describe('spec 0005 (3.4) · relacaoCargaSuporte: carga ÷ suporte', () => {
  it('CD-16 · 448,92 ÷ 432,95 kg PV/ha = 103,7%', () => {
    const relacao = relacaoCargaSuporte(kgPvPorHaDeTeste(448.9225968890468), kgPvPorHaDeTeste(432.95350166338756));

    expect(relacao.situacao).toBe('calculada');
    expect(relacao.situacao === 'calculada' && relacao.valor).toBeCloseTo(1.036884, CASAS_DECIMAIS_DOS_CASOS_DOURADOS);
  });

  it('sem carga, a relação é zero mesmo sem suporte', () => {
    expect(relacaoCargaSuporte(kgPvPorHaDeTeste(0), kgPvPorHaDeTeste(0))).toEqual({ situacao: 'calculada', valor: 0 });
  });

  it('ENG-031 · com carga e suporte zero não há relação: devolve "sem suporte" em vez de dividir por zero', () => {
    expect(relacaoCargaSuporte(kgPvPorHaDeTeste(100), kgPvPorHaDeTeste(0))).toEqual({ situacao: 'sem_suporte' });
  });
});

describe('D-912 · classificarLotacao: verde até 100%, amarelo até 110%, vermelho acima', () => {
  it.each([
    ['vazio', 0, DENTRO_DO_SUPORTE],
    ['a 50%', 0.5, DENTRO_DO_SUPORTE],
    ['a exatos 100%', 1, DENTRO_DO_SUPORTE],
    ['a 105%', 1.05, ATENCAO],
    ['a exatos 110%', 1.1, ATENCAO],
    ['a 110,0001%', 1.100001, ACIMA_DO_SUPORTE],
    ['a 585,6% (CD-14)', 5.85556, ACIMA_DO_SUPORTE],
  ])('pasto %s fica %o', (_caso, valor, esperado) => {
    expect(classificarLotacao({ situacao: 'calculada', valor }, FAIXAS_DE_LOTACAO_DA_PLANILHA)).toEqual(esperado);
  });

  it('CD-16 · a fazenda com 103,7% fica amarela, "atenção"', () => {
    const relacao = relacaoCargaSuporte(kgPvPorHaDeTeste(448.9225968890468), kgPvPorHaDeTeste(432.95350166338756));

    expect(classificarLotacao(relacao, FAIXAS_DE_LOTACAO_DA_PLANILHA)).toEqual(ATENCAO);
  });

  it('pasto com gado e sem suporte fica vermelho, "acima do suporte"', () => {
    expect(classificarLotacao({ situacao: 'sem_suporte' }, FAIXAS_DE_LOTACAO_DA_PLANILHA)).toEqual(ACIMA_DO_SUPORTE);
  });

  it('D-912 · as faixas são parâmetro da fazenda: com verde até 90% e amarelo até 100%, 95% fica amarelo', () => {
    const faixas = criarFaixasDeLotacao({ limiteDoVerde: 0.9, limiteDoAmarelo: 1 });

    expect(faixas.ok && classificarLotacao({ situacao: 'calculada', valor: 0.95 }, faixas.valor)).toEqual(ATENCAO);
  });
});
