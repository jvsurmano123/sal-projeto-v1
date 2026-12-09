import { describe, expect, it } from 'vitest';
import { diaDeTeste, instanteDeTeste } from '../testes/index.ts';
import {
  condicoesDeAlertaComOPadrao,
  reconciliarAlertasDaFazenda,
  type AcaoParaAlerta,
  type AlertaVigente,
} from './index.ts';

const AGORA = instanteDeTeste('2026-12-09T12:00:00Z');
const HOJE = diaDeTeste('2026-12-09');

function entrada({
  ultimoLancamentoEm = null,
  acoes = [],
  situacao = 'ativa',
}: {
  readonly ultimoLancamentoEm?: ReturnType<typeof instanteDeTeste> | null;
  readonly acoes?: ReadonlyArray<AcaoParaAlerta>;
  readonly situacao?: 'ativa' | 'inativa';
}) {
  return condicoesDeAlertaComOPadrao({
    ativa: situacao === 'ativa',
    ultimoLancamentoEm,
    acoes,
    hoje: HOJE,
    agora: AGORA,
  });
}

function acao(parcial: Partial<AcaoParaAlerta> = {}): AcaoParaAlerta {
  return {
    id: 'acao-1',
    titulo: 'Revisar sal',
    prazo: diaDeTeste('2026-12-08'),
    prioridade: 'media',
    situacao: 'aberta',
    ...parcial,
  };
}

describe('D-191 · D-993 · regra de fazenda sem lançamentos absorvida do SQL', () => {
  it('abre quando o último lançamento passou de 5 dias, no limite exato', () => {
    const alertas = entrada({ ultimoLancamentoEm: instanteDeTeste('2026-12-04T12:00:00Z') });

    expect(alertas).toEqual([
      {
        tipo: 'fazenda_sem_lancamentos',
        origemId: null,
        gravidade: 'atencao',
        titulo: 'Fazenda sem lançamentos',
        detalhe: 'Nenhum lançamento há mais de 5 dias',
      },
    ]);
  });

  it('não abre nem antes do limite nem sem nenhum lançamento', () => {
    expect(entrada({ ultimoLancamentoEm: instanteDeTeste('2026-12-04T12:00:00.001Z') })).toEqual([]);
    expect(entrada({ ultimoLancamentoEm: null })).toEqual([]);
  });

  it('não abre em fazenda inativa', () => {
    expect(entrada({ situacao: 'inativa', ultimoLancamentoEm: instanteDeTeste('2026-11-01T12:00:00Z') })).toEqual([]);
  });
});

describe('D-191 · D-192 · D-993 · regra de ação vencida absorvida do SQL', () => {
  it('abre a ação aberta com prazo anterior ao dia da fazenda', () => {
    expect(entrada({ acoes: [acao()] })).toEqual([
      {
        tipo: 'acao_vencida',
        origemId: 'acao-1',
        gravidade: 'atencao',
        titulo: 'Ação vencida · Revisar sal',
        detalhe: 'Venceu em 08/12/2026',
      },
    ]);
  });

  it('prioridade alta vira gravidade crítica', () => {
    expect(entrada({ acoes: [acao({ prioridade: 'alta' })] })[0]?.gravidade).toBe('critico');
  });

  it('não abre no próprio dia do prazo, nem para ação já feita', () => {
    expect(entrada({ acoes: [acao({ prazo: HOJE })] })).toEqual([]);
    expect(entrada({ acoes: [acao({ situacao: 'feita' })] })).toEqual([]);
  });
});

describe('D-192 · D-993 · reconciliação idempotente dos alertas', () => {
  const existente = (id: string, tipo: AlertaVigente['tipo'], origemId: string | null): AlertaVigente => ({
    id,
    tipo,
    origemId,
  });

  it('abre o que falta e fecha o que sumiu, sem repetir o que já está aberto', () => {
    const reconciliacao = reconciliarAlertasDaFazenda({
      existentes: [existente('a1', 'fazenda_sem_lancamentos', null), existente('a2', 'acao_vencida', 'acao-1')],
      esperados: [
        {
          tipo: 'fazenda_sem_lancamentos',
          origemId: null,
          gravidade: 'atencao',
          titulo: 'Fazenda sem lançamentos',
          detalhe: 'Nenhum lançamento há mais de 5 dias',
        },
      ],
    });

    expect(reconciliacao).toEqual({ abrir: [], fechar: ['a2'] });
  });

  it('duas execuções iguais não abrem nem fecham nada', () => {
    const esperado = {
      tipo: 'acao_vencida' as const,
      origemId: 'acao-1',
      gravidade: 'atencao' as const,
      titulo: 'Ação vencida · Revisar sal',
      detalhe: 'Venceu em 08/12/2026',
    };
    const primeira = reconciliarAlertasDaFazenda({ existentes: [], esperados: [esperado] });
    const depois = reconciliarAlertasDaFazenda({
      existentes: [existente('a1', 'acao_vencida', 'acao-1')],
      esperados: [esperado],
    });

    expect(primeira).toEqual({ abrir: [esperado], fechar: [] });
    expect(depois).toEqual({ abrir: [], fechar: [] });
  });
});
