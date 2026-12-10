import { describe, expect, it } from 'vitest';
import { calcularDesvioDoLote } from '../distribuicao/desvioDeConsumo.ts';
import { idDerivado } from '../campo/apoio.ts';
import { CENARIO_DO_REBANHO_DA_EPOCA } from '../testes/cenarioDoRebanhoDaEpoca.ts';
import { animaisDiaDoLoteNaEpoca, cabecasMediasDaFazendaNaEpoca, type EventoDaEpoca } from './efetivoDaEpoca.ts';

const LOTE = '00000000-0000-4000-8000-000000000001';
const OUTRO = '00000000-0000-4000-8000-000000000002';
const E1 = '00000000-0000-4000-8000-0000000000e1';

function transferencia(entrada: {
  readonly id: string;
  readonly dia: string;
  readonly cabecas: number;
  readonly novoNome: string | null;
}): EventoDaEpoca {
  return {
    id: entrada.id,
    tipo: 'transferencia',
    diaFato: entrada.dia,
    payload: {
      loteId: LOTE,
      destinos: [
        {
          pastoId: OUTRO,
          juntarComLoteId: null,
          novoNome: entrada.novoNome,
          linhas: [{ composicaoId: OUTRO, cabecas: entrada.cabecas }],
        },
      ],
    },
  };
}

function lote(cabecasAtuais: number, criadoEm = '2025-06-01') {
  return { id: LOTE, cabecasAtuais, criadoEm };
}

describe('E16.2.1 · animais-dia do lote pela época', () => {
  it('transferência de saída no meio do período devolve os mesmos 6.200 animais-dia do app atual', () => {
    const resultado = animaisDiaDoLoteNaEpoca({
      lote: lote(100),
      eventos: [
        transferencia({
          id: E1,
          dia: '2026-02-15',
          cabecas: 100,
          novoNome: 'Lote novo',
        }),
      ],
      lotesExistentes: [LOTE, idDerivado(E1, 100)],
      inicio: '2026-01-01',
      fim: '2026-01-31',
    });
    expect(resultado).toEqual({ ok: true, valor: 6200 });
    const desvio = calcularDesvioDoLote({ metaG: 80, animaisDia: 6200, entregueKg: 525 });
    expect(desvio?.esperadoG).toBe(80);
    expect(desvio?.realizadoG).toBeCloseTo(84.677, 3);
    expect(desvio?.desvio.percentual).toBe(5.8);
  });

  it('morte no meio do período devolve 1.720 animais-dia, como a meta do app atual', () => {
    const resultado = animaisDiaDoLoteNaEpoca({
      lote: lote(90),
      eventos: [
        {
          id: '00000000-0000-4000-8000-0000000000e2',
          tipo: 'morte',
          diaFato: '2026-11-10',
          payload: { loteId: LOTE, cabecas: 10 },
        },
      ],
      lotesExistentes: [LOTE],
      inicio: '2026-11-01',
      fim: '2026-11-18',
    });
    expect(resultado).toEqual({ ok: true, valor: 1720 });
    expect(calcularDesvioDoLote({ metaG: 300, animaisDia: 1720, entregueKg: 500 })?.desvio.percentual).toBe(-3.1);
  });

  it('nascimento no meio do período entra só do dia seguinte e soma 3.050 animais-dia', () => {
    const resultado = animaisDiaDoLoteNaEpoca({
      lote: lote(105),
      eventos: [
        {
          id: '00000000-0000-4000-8000-0000000000e3',
          tipo: 'nascimento',
          diaFato: '2026-11-20',
          payload: { loteId: LOTE, linhas: [{ sexo: 'femea', cabecas: 5 }] },
        },
      ],
      lotesExistentes: [LOTE],
      inicio: '2026-11-01',
      fim: '2026-11-30',
    });
    expect(resultado).toEqual({ ok: true, valor: 3050 });
    expect(calcularDesvioDoLote({ metaG: 200, animaisDia: 3050, entregueKg: 600 })?.desvio.percentual).toBe(-1.6);
  });

  it('lote arquivado no meio do período soma só até o arquivamento', () => {
    const resultado = animaisDiaDoLoteNaEpoca({
      lote: lote(0),
      eventos: [
        {
          id: '00000000-0000-4000-8000-0000000000e4',
          tipo: 'lote_encerrado',
          diaFato: '2026-11-10',
          payload: { loteId: LOTE, zerados: 100 },
        },
      ],
      lotesExistentes: [LOTE],
      inicio: '2026-11-01',
      fim: '2026-11-30',
    });
    expect(resultado).toEqual({ ok: true, valor: 1000 });
    expect(calcularDesvioDoLote({ metaG: 300, animaisDia: 1000, entregueKg: 250 })?.desvio.percentual).toBe(-16.7);
  });

  it('lote criado depois do período ou arquivado antes dele soma zero', () => {
    expect(
      animaisDiaDoLoteNaEpoca({
        lote: lote(100, '2026-12-01'),
        eventos: [],
        lotesExistentes: [LOTE],
        inicio: '2026-11-01',
        fim: '2026-11-30',
      }),
    ).toEqual({ ok: true, valor: 0 });
    expect(
      animaisDiaDoLoteNaEpoca({
        lote: lote(0, '2025-01-01'),
        eventos: [],
        lotesExistentes: [LOTE],
        inicio: '2026-11-01',
        fim: '2026-11-30',
      }),
    ).toEqual({
      ok: true,
      valor: 0,
    });
  });

  it('transferência do lote inteiro não muda o rebanho antes do período', () => {
    const resultado = animaisDiaDoLoteNaEpoca({
      lote: lote(100),
      eventos: [
        transferencia({
          id: '00000000-0000-4000-8000-0000000000e5',
          dia: '2026-02-15',
          cabecas: 100,
          novoNome: null,
        }),
      ],
      lotesExistentes: [LOTE],
      inicio: '2026-01-01',
      fim: '2026-01-31',
    });
    expect(resultado).toEqual({ ok: true, valor: 3100 });
  });

  it('o cenário compartilhado passa pelo domínio com 3.100 animais-dia', () => {
    const resultado = animaisDiaDoLoteNaEpoca(CENARIO_DO_REBANHO_DA_EPOCA);
    expect(resultado).toEqual({ ok: true, valor: 3100 });
    expect(
      calcularDesvioDoLote({
        metaG: CENARIO_DO_REBANHO_DA_EPOCA.metaG,
        animaisDia: 3100,
        entregueKg: CENARIO_DO_REBANHO_DA_EPOCA.entregueKg,
      })?.desvio.percentual,
    ).toBe(-46.2);
  });

  it('período inválido devolve falha de domínio', () => {
    expect(
      animaisDiaDoLoteNaEpoca({
        lote: lote(10),
        eventos: [],
        lotesExistentes: [LOTE],
        inicio: '2026-02-01',
        fim: '2026-01-01',
      }),
    ).toEqual({
      ok: false,
      erro: { codigo: 'periodo_invalido' },
    });
  });
});

describe('E5.1 · rebanho real da fazenda no mês pela média de animais-dia', () => {
  it('soma os lotes e divide pelos dias do mês: 1.000 + 1.500 animais-dia em 30 dias dão 83 cabeças', () => {
    expect(
      cabecasMediasDaFazendaNaEpoca({
        lotes: [lote(0), { id: OUTRO, cabecasAtuais: 50, criadoEm: '2025-01-01' }],
        eventos: [
          {
            id: '00000000-0000-4000-8000-0000000000e4',
            tipo: 'lote_encerrado',
            diaFato: '2026-11-10',
            payload: { loteId: LOTE, zerados: 100 },
          },
        ],
        inicio: '2026-11-01',
        fim: '2026-11-30',
      }),
    ).toEqual({ ok: true, valor: 83 });
  });

  it('sem nenhum animal no mês devolve sem base (null), nunca zero inventado', () => {
    expect(cabecasMediasDaFazendaNaEpoca({ lotes: [], eventos: [], inicio: '2026-11-01', fim: '2026-11-30' })).toEqual({
      ok: true,
      valor: null,
    });
    expect(
      cabecasMediasDaFazendaNaEpoca({
        lotes: [lote(100, '2026-12-01')],
        eventos: [],
        inicio: '2026-11-01',
        fim: '2026-11-30',
      }),
    ).toEqual({ ok: true, valor: null });
  });

  it('período inválido devolve a falha do domínio', () => {
    expect(
      cabecasMediasDaFazendaNaEpoca({ lotes: [lote(10)], eventos: [], inicio: '2026-11-30', fim: '2026-11-01' }),
    ).toEqual({ ok: false, erro: { codigo: 'periodo_invalido' } });
  });
});
