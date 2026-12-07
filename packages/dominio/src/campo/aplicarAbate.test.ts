import { describe, expect, it } from 'vitest';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { aplicarLancamento } from './aplicarLancamento.ts';
import { cabecasDoLote } from './apoio.ts';
import type { FatoDoCampo, PayloadsDoCampo } from './lancamento.ts';
import type { LoteDoCampo, PacoteDoCampo } from './pacoteDoCampo.ts';

const LINHAS = [{ composicaoId: I.linhaGarrotes, cabecas: 1 }];

function aplicar(fato: FatoDoCampo) {
  return aplicarLancamento(pacoteDoCampoDeTeste(), lancamentoDeTeste(fato), HOJE_NO_CAMPO);
}

function codigo(fato: FatoDoCampo): string {
  const aplicado = aplicar(fato);
  return aplicado.ok ? 'aceito' : aplicado.erro.codigo;
}

function depois(fato: FatoDoCampo): PacoteDoCampo {
  const aplicado = aplicar(fato);
  if (!aplicado.ok) throw new Error(aplicado.erro.codigo);
  return aplicado.valor;
}

function lote(pacote: PacoteDoCampo): LoteDoCampo {
  const achado = pacote.lotes.find((atual) => atual.id === I.loteGarrotes);
  if (achado === undefined) throw new Error('lote_ausente');
  return achado;
}

function abate(linhas: ReadonlyArray<{ composicaoId: string; cabecas: number }>): PayloadsDoCampo['abate'] {
  return { loteId: I.loteGarrotes, linhas, pesoVivoKg: 500, pesoCarcacaKg: 250, gta: null };
}

describe('D-073 · o abate tira as cabeças do lote e encerra o lote vazio', () => {
  it('baixa só as cabeças abatidas e mantém o lote ativo', () => {
    const pacote = depois({ tipo: 'abate', payload: abate([{ composicaoId: I.linhaGarrotes, cabecas: 30 }]) });
    expect(cabecasDoLote(lote(pacote))).toBe(70);
    expect(lote(pacote).ativo).toBe(true);
  });

  it('abate do lote inteiro encerra o lote', () => {
    const pacote = depois({ tipo: 'abate', payload: abate([{ composicaoId: I.linhaGarrotes, cabecas: 100 }]) });
    expect(lote(pacote)).toMatchObject({ ativo: false, composicao: [{ cabecas: 0 }] });
  });

  it('recusa peso vivo inválido, carcaça não positiva e lote inexistente', () => {
    expect(codigo({ tipo: 'abate', payload: { ...abate(LINHAS), pesoVivoKg: 0 } })).toBe('peso_invalido');
    expect(codigo({ tipo: 'abate', payload: { ...abate(LINHAS), pesoCarcacaKg: 0 } })).toBe('peso_invalido');
    expect(codigo({ tipo: 'abate', payload: { ...abate(LINHAS), loteId: 'x' } })).toBe('lote_nao_encontrado');
  });
});

describe('D-073 · a venda tira as cabeças e recusa peso e lote inválidos', () => {
  const VENDA: PayloadsDoCampo['venda'] = {
    loteId: I.loteGarrotes,
    linhas: LINHAS,
    pesoVivoKg: null,
    gta: null,
  };

  it('baixa as cabeças vendidas', () => {
    const pacote = depois({
      tipo: 'venda',
      payload: { ...VENDA, linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 40 }] },
    });
    expect(cabecasDoLote(lote(pacote))).toBe(60);
  });

  it('recusa peso zero ou negativo e lote inexistente', () => {
    expect(codigo({ tipo: 'venda', payload: { ...VENDA, pesoVivoKg: 0 } })).toBe('peso_invalido');
    expect(codigo({ tipo: 'venda', payload: { ...VENDA, pesoVivoKg: -1 } })).toBe('peso_invalido');
    expect(codigo({ tipo: 'venda', payload: { ...VENDA, loteId: 'x' } })).toBe('lote_nao_encontrado');
  });
});
