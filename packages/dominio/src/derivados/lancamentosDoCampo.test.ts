import { describe, expect, it } from 'vitest';
import { instanteDeTeste } from '../testes/index.ts';
import {
  ORIGEM_DO_LANCAMENTO_DO_CAMPO,
  SITUACOES_QUE_CONTAM_COMO_LANCAMENTO_DO_CAMPO,
  TIPOS_DE_VISITA_DA_MAXIMA,
  contaComoLancamentoDoCampo,
  ultimoLancamentoDoCampo,
  type EventoDoCampoParaUltimoLancamento,
} from './index.ts';

const REGISTRADO = instanteDeTeste('2026-12-08T12:00:00Z');

function lancamento(parcial: Partial<EventoDoCampoParaUltimoLancamento> = {}): EventoDoCampoParaUltimoLancamento {
  return {
    origem: ORIGEM_DO_LANCAMENTO_DO_CAMPO,
    tipo: 'distribuicao',
    situacao: 'aceito',
    autorTemVinculoComAFazenda: true,
    autorEhDaEquipeMaxima: false,
    registradoEm: REGISTRADO,
    ...parcial,
  };
}

describe('D-1016 · o lançamento do campo da fazenda', () => {
  it('conta as situações aceito, aguardando aprovação e em revisão', () => {
    expect(SITUACOES_QUE_CONTAM_COMO_LANCAMENTO_DO_CAMPO).toEqual(['aceito', 'aguardando_aprovacao', 'em_revisao']);
    for (const situacao of SITUACOES_QUE_CONTAM_COMO_LANCAMENTO_DO_CAMPO) {
      expect(contaComoLancamentoDoCampo(lancamento({ situacao }))).toBe(true);
    }
  });

  it('não conta rejeitado nem anulado', () => {
    expect(contaComoLancamentoDoCampo(lancamento({ situacao: 'rejeitado' }))).toBe(false);
    expect(contaComoLancamentoDoCampo(lancamento({ situacao: 'anulado' }))).toBe(false);
  });

  it('não conta nenhum tipo de visita da Máxima, mesmo entrando pela origem do campo', () => {
    for (const tipo of TIPOS_DE_VISITA_DA_MAXIMA) {
      expect(contaComoLancamentoDoCampo(lancamento({ tipo }))).toBe(false);
    }
  });

  it('não conta evento de outra origem', () => {
    expect(contaComoLancamentoDoCampo(lancamento({ origem: 'central' }))).toBe(false);
    expect(contaComoLancamentoDoCampo(lancamento({ origem: 'visita_consultor' }))).toBe(false);
  });

  it('não conta autor sem vínculo com a fazenda nem autor da equipe Máxima', () => {
    expect(contaComoLancamentoDoCampo(lancamento({ autorTemVinculoComAFazenda: false }))).toBe(false);
    expect(
      contaComoLancamentoDoCampo(lancamento({ autorTemVinculoComAFazenda: true, autorEhDaEquipeMaxima: true })),
    ).toBe(false);
  });

  it('escolhe o mais novo que conta e ignora os que não contam', () => {
    const antigo = instanteDeTeste('2026-12-01T12:00:00Z');
    const recente = instanteDeTeste('2026-12-07T12:00:00Z');

    expect(
      ultimoLancamentoDoCampo([
        lancamento({ registradoEm: recente, situacao: 'rejeitado' }),
        lancamento({ registradoEm: antigo, tipo: 'visita_aberta' }),
        lancamento({ registradoEm: antigo, situacao: 'aceito' }),
      ]),
    ).toBe(antigo);
    expect(ultimoLancamentoDoCampo([lancamento({ situacao: 'anulado' })])).toBeNull();
    expect(ultimoLancamentoDoCampo([])).toBeNull();
  });
});
