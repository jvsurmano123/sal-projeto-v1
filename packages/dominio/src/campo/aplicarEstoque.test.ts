import { describe, expect, it } from 'vitest';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { aplicarLancamento } from './aplicarLancamento.ts';
import { formulaVigente } from './aplicarEstoque.ts';
import type { FatoDoCampo, PayloadsDoCampo } from './lancamento.ts';
import type { CamadaDoCampo, PacoteDoCampo } from './pacoteDoCampo.ts';

const CAMADA: CamadaDoCampo = {
  id: '00000000-0000-4000-8020-000000000001',
  suplementoId: I.mineral,
  formulaVersaoId: I.formulaV1,
  batidaEventoId: '00000000-0000-4000-8021-000000000001',
  produzidaEm: '2026-10-01',
  sacosProduzidos: 40,
  sacosRestantes: 4,
};

const BATIDA: PayloadsDoCampo['batida'] = {
  suplementoId: I.mineral,
  formulaVersaoId: I.formulaV2,
  sacos: 1,
  extras: [],
  observacao: null,
};

const DISTRIBUICAO: PayloadsDoCampo['distribuicao'] = {
  cochoId: I.cochoBuriti,
  loteId: I.loteGarrotes,
  suplementoId: I.mineral,
  sacos: 1,
  instrucaoSacos: null,
  modo: 'hoje',
  detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
};

function aplicar(fato: FatoDoCampo, pacote = pacoteDoCampoDeTeste()) {
  return aplicarLancamento(pacote, lancamentoDeTeste(fato), HOJE_NO_CAMPO);
}

function codigo(fato: FatoDoCampo, pacote = pacoteDoCampoDeTeste()): string {
  const aplicado = aplicar(fato, pacote);
  return aplicado.ok ? 'aceito' : aplicado.erro.codigo;
}

function depois(fato: FatoDoCampo, pacote = pacoteDoCampoDeTeste()): PacoteDoCampo {
  const aplicado = aplicar(fato, pacote);
  if (!aplicado.ok) throw new Error(aplicado.erro.codigo);
  return aplicado.valor;
}

function quilos(pacote: PacoteDoCampo, insumoId: string): number | undefined {
  return pacote.insumos.find(({ id }) => id === insumoId)?.quilos;
}

function comSuplemento(mudanca: { readonly pesoDoSacoKg: number | null; readonly sacos: number | null }) {
  return pacoteDoCampoDeTeste({
    suplementos: [{ id: I.mineral, nome: 'Sal mineral', tipo: 'mineral', ...mudanca }],
  });
}

describe('D-308 · a fórmula vigente é a mais nova e o maior número desempata', () => {
  it('escolhe a mais recente, ignora a futura e desempata pelo número', () => {
    const pacote = pacoteDoCampoDeTeste();
    const futura = pacote.formulas.map((formula) =>
      formula.id === I.formulaV2 ? { ...formula, vigenteDesde: '2027-01-01' } : formula,
    );
    expect(formulaVigente(pacoteDoCampoDeTeste({ formulas: futura }), I.mineral, HOJE_NO_CAMPO)?.id).toBe(I.formulaV1);
    const mesmoDia = pacote.formulas.map((formula) => ({ ...formula, vigenteDesde: '2026-01-01' }));
    expect(formulaVigente(pacoteDoCampoDeTeste({ formulas: mesmoDia }), I.mineral, HOJE_NO_CAMPO)?.id).toBe(
      I.formulaV2,
    );
    expect(
      formulaVigente(pacoteDoCampoDeTeste({ formulas: [...mesmoDia].reverse() }), I.mineral, HOJE_NO_CAMPO)?.id,
    ).toBe(I.formulaV2);
    expect(formulaVigente(pacoteDoCampoDeTeste({ formulas: [] }), I.mineral, HOJE_NO_CAMPO)).toBeUndefined();
  });
});

describe('D-308 · a batida recusa suplemento ausente e saco sem peso', () => {
  it('recusa suplemento que o aparelho não conhece', () => {
    expect(codigo({ tipo: 'batida', payload: { ...BATIDA, suplementoId: 'x' } })).toBe('suplemento_nao_encontrado');
  });

  it('recusa suplemento sem peso do saco', () => {
    expect(codigo({ tipo: 'batida', payload: { ...BATIDA, suplementoId: I.semPeso } })).toBe('sem_peso_do_saco');
  });

  it('parte do zero quando o suplemento não tem contagem de sacos', () => {
    const pacote = depois({ tipo: 'batida', payload: BATIDA }, comSuplemento({ pesoDoSacoKg: 25, sacos: null }));
    expect(pacote.suplementos[0]?.sacos).toBe(1);
  });
});

describe('D-308 · a entrada e a baixa validam insumo, embalagem e quantidade', () => {
  it('aceita entrada sem embalagem tratando as unidades como quilos', () => {
    const pacote = depois({
      tipo: 'estoque_entrada',
      payload: { insumoId: I.sal, embalagemId: null, embalagens: 5, observacao: null },
    });
    expect(quilos(pacote, I.sal)).toBe(305);
    expect(
      codigo({
        tipo: 'estoque_entrada',
        payload: { insumoId: 'x', embalagemId: null, embalagens: 5, observacao: null },
      }),
    ).toBe('insumo_nao_encontrado');
  });

  it('a baixa recusa insumo ausente, quantidade zero e saldo insuficiente', () => {
    const baixa = (itens: ReadonlyArray<{ insumoId: string; quilos: number }>) =>
      codigo({ tipo: 'estoque_baixa', payload: { itens, motivo: 'x' } });
    expect(baixa([{ insumoId: 'x', quilos: 1 }])).toBe('insumo_nao_encontrado');
    expect(baixa([{ insumoId: I.sal, quilos: 0 }])).toBe('quantidade_invalida');
    expect(baixa([{ insumoId: I.sal, quilos: 301 }])).toBe('saldo_insuficiente');
  });
});

describe('D-323 · o ajuste valida insumo, motivo, contagem e saldo final', () => {
  it('recusa insumo ausente, motivo vazio e contagem negativa', () => {
    const ajuste = (mudanca: Partial<PayloadsDoCampo['estoque_ajuste']>) =>
      codigo({
        tipo: 'estoque_ajuste',
        payload: { insumoId: I.sal, quilosContados: 1, saldoNaContagem: 1, motivo: 'x', ...mudanca },
      });
    expect(ajuste({ insumoId: 'x' })).toBe('insumo_nao_encontrado');
    expect(ajuste({ motivo: ' ' })).toBe('motivo_obrigatorio');
    expect(ajuste({ quilosContados: -1 })).toBe('quantidade_invalida');
  });

  it('recusa o ajuste que deixaria o saldo negativo', () => {
    expect(
      codigo({
        tipo: 'estoque_ajuste',
        payload: { insumoId: I.sal, quilosContados: 0, saldoNaContagem: 400, motivo: 'x' },
      }),
    ).toBe('saldo_insuficiente');
  });
});

describe('D-309 · a distribuição consome as camadas do produto pronto', () => {
  it('recusa suplemento que o aparelho não conhece', () => {
    expect(codigo({ tipo: 'distribuicao', payload: { ...DISTRIBUICAO, suplementoId: 'x' } })).toBe(
      'suplemento_nao_encontrado',
    );
  });

  it('sem fórmula o suplemento não controla produto pronto e a distribuição não mexe no estoque', () => {
    const pacote = depois(
      { tipo: 'distribuicao', payload: DISTRIBUICAO },
      pacoteDoCampoDeTeste({
        formulas: [],
        suplementos: [{ id: I.mineral, nome: 'Sal', tipo: 'mineral', pesoDoSacoKg: 25, sacos: 3 }],
      }),
    );
    expect(pacote.suplementos[0]?.sacos).toBe(3);
    expect(pacote.camadas).toEqual(pacoteDoCampoDeTeste().camadas);
  });

  it('produto pronto sem contagem de sacos não tem saldo para lançar', () => {
    const pacote = comSuplemento({ pesoDoSacoKg: 25, sacos: null });
    expect(codigo({ tipo: 'distribuicao', payload: DISTRIBUICAO }, pacote)).toBe('produto_pronto_insuficiente');
  });

  it('ignora camada de outro suplemento e camada já vazia', () => {
    const camadas = [
      { ...CAMADA },
      { ...CAMADA, id: 'camada-de-outro', suplementoId: I.semPeso, sacosRestantes: 5, produzidaEm: '2026-10-02' },
      { ...CAMADA, id: 'camada-vazia', sacosRestantes: 0, produzidaEm: '2026-10-03' },
    ];
    const pacote = depois({ tipo: 'distribuicao', payload: DISTRIBUICAO }, pacoteDoCampoDeTeste({ camadas }));
    expect(pacote.camadas.map(({ sacosRestantes }) => sacosRestantes)).toEqual([3, 5, 0]);
  });
});
