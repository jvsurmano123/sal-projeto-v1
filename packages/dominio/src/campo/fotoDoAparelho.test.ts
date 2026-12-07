import { describe, expect, it } from 'vitest';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { anotarNoHistorico } from './aplicarLancamento.ts';
import type { LancamentoNaFila } from './fotoDoAparelho.ts';
import { fotoDoAparelho } from './fotoDoAparelho.ts';
import type { PayloadsDoCampo } from './lancamento.ts';

const DISTRIBUICAO: PayloadsDoCampo['distribuicao'] = {
  cochoId: I.cochoBuriti,
  loteId: I.loteGarrotes,
  suplementoId: I.mineral,
  sacos: 1,
  instrucaoSacos: null,
  modo: 'hoje',
  detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
};

function naFila(mudancas: Partial<LancamentoNaFila> = {}): LancamentoNaFila {
  return {
    lancamento: lancamentoDeTeste({ tipo: 'distribuicao', payload: DISTRIBUICAO }),
    autorId: I.usuario,
    hoje: HOJE_NO_CAMPO,
    decisao: 'pode',
    situacao: 'aguardando_envio',
    ...mudancas,
  };
}

function comEvento(item: LancamentoNaFila) {
  return anotarNoHistorico(pacoteDoCampoDeTeste(), item.lancamento, {
    autorId: item.autorId,
    situacao: 'aceito',
  });
}

describe('D-206 · a foto do aparelho soma a fila de lançamentos', () => {
  it('aplica o lançamento aceito e grava o evento no histórico', () => {
    const pacote = fotoDoAparelho(pacoteDoCampoDeTeste(), [naFila()]);
    expect(pacote.suplementos[0]?.sacos).toBe(11);
    expect(pacote.eventos).toMatchObject([{ tipo: 'distribuicao', situacao: 'aceito', autorId: I.usuario }]);
  });

  it('não soma duas vezes o lançamento que já está no histórico', () => {
    const item = naFila();
    const pacote = comEvento(item);
    expect(fotoDoAparelho(pacote, [item])).toBe(pacote);
  });

  it('a guarda do histórico ignora o evento já anotado', () => {
    const item = naFila();
    const umaVez = anotarNoHistorico(pacoteDoCampoDeTeste(), item.lancamento, {
      autorId: item.autorId,
      situacao: 'aceito',
    });
    expect(anotarNoHistorico(umaVez, item.lancamento, { autorId: item.autorId, situacao: 'aceito' })).toBe(umaVez);
  });

  it('mantém fora da foto o lançamento recusado, rejeitado ou anulado', () => {
    const pacote = pacoteDoCampoDeTeste();
    expect(fotoDoAparelho(pacote, [naFila({ situacao: 'recusado' })])).toBe(pacote);
    expect(fotoDoAparelho(pacote, [naFila({ situacao: 'rejeitado' })])).toBe(pacote);
    expect(fotoDoAparelho(pacote, [naFila({ situacao: 'anulado' })])).toBe(pacote);
  });

  it('leva para o histórico, sem aplicar, o que está em revisão ou aguardando aprovação', () => {
    const revisao = fotoDoAparelho(pacoteDoCampoDeTeste(), [naFila({ situacao: 'em_revisao' })]);
    expect(revisao.eventos).toMatchObject([{ situacao: 'em_revisao' }]);
    expect(revisao.suplementos[0]?.sacos).toBe(12);
    const aprovacao = fotoDoAparelho(pacoteDoCampoDeTeste(), [naFila({ situacao: 'aguardando_aprovacao' })]);
    expect(aprovacao.eventos).toMatchObject([{ situacao: 'aguardando_aprovacao' }]);
  });

  it('transforma em aguardando aprovação o envio que exige aprovação', () => {
    const pacote = fotoDoAparelho(pacoteDoCampoDeTeste(), [naFila({ decisao: 'pode_com_aprovacao' })]);
    expect(pacote.eventos).toMatchObject([{ situacao: 'aguardando_aprovacao' }]);
    expect(pacote.suplementos[0]?.sacos).toBe(12);
  });

  it('ignora o lançamento inválido sem quebrar a foto', () => {
    const item = naFila({
      lancamento: lancamentoDeTeste({ tipo: 'distribuicao', payload: { ...DISTRIBUICAO, loteId: 'x' } }),
    });
    const pacote = pacoteDoCampoDeTeste();
    expect(fotoDoAparelho(pacote, [item])).toBe(pacote);
  });
});
