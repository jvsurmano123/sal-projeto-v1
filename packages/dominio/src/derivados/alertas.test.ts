import { describe, expect, it } from 'vitest';
import { diaDeTeste, instanteDeTeste } from '../testes/index.ts';
import {
  aplicarAjustesDosLimites,
  condicoesDeAlertaComOPadrao,
  limitesDoPadraoDeAlertas,
  reconciliarAlertasDaFazenda,
  type AcaoParaAlerta,
  type AlertaVigente,
  type CategoriaSemPlanoNoPan,
  type EstoqueParaAlerta,
  type LimitesDosAlertas,
  type MorteParaAlerta,
  type SanidadeParaAlerta,
} from './index.ts';

const AGORA = instanteDeTeste('2026-12-09T12:00:00Z');
const HOJE = diaDeTeste('2026-12-09');

function entrada({
  ultimoLancamentoEm = null,
  acoes = [],
  situacao = 'ativa',
  mortes = [],
  rebanho = 0,
  estoques = [],
  sanidades = [],
  categoriasSemPlanoNoPan = [],
  limites = null,
}: {
  readonly ultimoLancamentoEm?: ReturnType<typeof instanteDeTeste> | null;
  readonly acoes?: ReadonlyArray<AcaoParaAlerta>;
  readonly situacao?: 'ativa' | 'inativa';
  readonly mortes?: ReadonlyArray<MorteParaAlerta>;
  readonly rebanho?: number;
  readonly estoques?: ReadonlyArray<EstoqueParaAlerta>;
  readonly sanidades?: ReadonlyArray<SanidadeParaAlerta>;
  readonly categoriasSemPlanoNoPan?: ReadonlyArray<CategoriaSemPlanoNoPan>;
  readonly limites?: LimitesDosAlertas | null;
}) {
  return condicoesDeAlertaComOPadrao({
    ativa: situacao === 'ativa',
    ultimoLancamentoEm,
    acoes,
    hoje: HOJE,
    agora: AGORA,
    mortes,
    rebanho,
    estoques,
    sanidades,
    categoriasSemPlanoNoPan,
    limites,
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

  it('não abre sem nenhum lançamento nem sem histórico, mas abre com histórico e sem lançamento do campo', () => {
    expect(entrada({ ultimoLancamentoEm: instanteDeTeste('2026-12-04T12:00:00.001Z') })).toEqual([]);
    expect(entrada({ ultimoLancamentoEm: null })).toEqual([]);
    expect(
      condicoesDeAlertaComOPadrao({
        ativa: true,
        ultimoLancamentoEm: null,
        temEventos: true,
        acoes: [],
        hoje: HOJE,
        agora: AGORA,
      }),
    ).toEqual([
      {
        tipo: 'fazenda_sem_lancamentos',
        origemId: null,
        gravidade: 'atencao',
        titulo: 'Fazenda sem lançamentos',
        detalhe: 'Nenhum lançamento há mais de 5 dias',
      },
    ]);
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

const LIMITES: LimitesDosAlertas = {
  mortalidade: { percentual: 2, janelaDias: 365 },
  estoque: { dias: 10 },
};

function morte(diaFato: string, cabecas: number): MorteParaAlerta {
  return { id: `morte-${diaFato}`, diaFato: diaDeTeste(diaFato), cabecas };
}

function estoque(parcial: Partial<EstoqueParaAlerta> = {}): EstoqueParaAlerta {
  return { suplementoId: 'suplemento-1', nome: 'Proteinado', saldoSacos: 5, consumoDiarioSacos: 1, ...parcial };
}

function sanidade(parcial: Partial<SanidadeParaAlerta> = {}): SanidadeParaAlerta {
  return { itemId: 'item-1', nome: 'Raiva', ano: 2026, mes: 10, aplicada: false, ...parcial };
}

function categoria(parcial: Partial<CategoriaSemPlanoNoPan> = {}): CategoriaSemPlanoNoPan {
  return { categoriaId: 'categoria-1', nome: 'Garrotes', comPlano: false, ...parcial };
}

describe('D-190 · D-195 · mortalidade anormal', () => {
  it('abre crítico quando a mortalidade passa do limite da janela', () => {
    expect(entrada({ mortes: [morte('2026-12-01', 30)], rebanho: 1000, limites: LIMITES })).toContainEqual({
      tipo: 'mortalidade_anormal',
      origemId: null,
      gravidade: 'critico',
      titulo: 'Mortalidade anormal',
      detalhe: 'Mortalidade de 3% em 365 dias, acima do limite de 2%',
    });
  });

  it('respeita o ajuste por cliente e fecha quando a morte sai da janela', () => {
    const ajustado = { ...LIMITES, mortalidade: { percentual: 4, janelaDias: 365 } };
    expect(entrada({ mortes: [morte('2026-12-01', 30)], rebanho: 1000, limites: ajustado })).toEqual([]);
    expect(entrada({ mortes: [morte('2025-11-01', 300)], rebanho: 1000, limites: LIMITES })).toEqual([]);
  });

  it('não abre sem rebanho ou sem limites', () => {
    expect(entrada({ mortes: [morte('2026-12-01', 30)], rebanho: 0, limites: LIMITES })).toEqual([]);
    expect(entrada({ mortes: [morte('2026-12-01', 30)], rebanho: 1000, limites: null })).toEqual([]);
  });
});

describe('D-191 · D-195 · estoque acabando', () => {
  it('abre crítico quando o estoque dura menos que o limite', () => {
    expect(entrada({ estoques: [estoque()], limites: LIMITES })).toContainEqual({
      tipo: 'estoque_acabando',
      origemId: 'suplemento-1',
      gravidade: 'critico',
      titulo: 'Estoque acabando · Proteinado',
      detalhe: 'Dura 5 dias; o limite é 10 dias',
    });
  });

  it('fecha quando o estoque volta e respeita o ajuste por cliente', () => {
    expect(entrada({ estoques: [estoque({ saldoSacos: 20 })], limites: LIMITES })).toEqual([]);
    expect(entrada({ estoques: [estoque()], limites: { ...LIMITES, estoque: { dias: 3 } } })).toEqual([]);
  });

  it('não abre sem consumo conhecido nem sem limites', () => {
    expect(entrada({ estoques: [estoque({ consumoDiarioSacos: 0 })], limites: LIMITES })).toEqual([]);
    expect(entrada({ estoques: [estoque()], limites: null })).toEqual([]);
  });
});

describe('D-135 · sanitário atrasado', () => {
  it('abre quando o mês passou e a aplicação não foi registrada', () => {
    expect(entrada({ sanidades: [sanidade()] })).toContainEqual({
      tipo: 'sanitario_atrasado',
      origemId: 'item-1',
      gravidade: 'atencao',
      titulo: 'Sanitário atrasado · Raiva',
      detalhe: 'Deveria ter sido aplicado até 31/10/2026',
    });
  });

  it('fecha quando a aplicação é registrada e não abre no mês corrente', () => {
    expect(entrada({ sanidades: [sanidade({ aplicada: true })] })).toEqual([]);
    expect(entrada({ sanidades: [sanidade({ mes: 12 })] })).toEqual([]);
  });

  it('não abre sem calendário', () => {
    expect(entrada({ sanidades: [] })).toEqual([]);
  });
});

describe('D-305 · categoria sem plano no PAN', () => {
  it('abre para a categoria do rebanho que não tem plano no mês', () => {
    expect(entrada({ categoriasSemPlanoNoPan: [categoria()] })).toContainEqual({
      tipo: 'categoria_sem_plano_no_pan',
      origemId: 'categoria-1',
      gravidade: 'atencao',
      titulo: 'Categoria sem plano no PAN · Garrotes',
      detalhe: 'A categoria está no rebanho e não tem plano no PAN deste mês',
    });
  });

  it('fecha quando o PAN cobre a categoria e não abre sem rebanho', () => {
    expect(entrada({ categoriasSemPlanoNoPan: [categoria({ comPlano: true })] })).toEqual([]);
    expect(entrada({ categoriasSemPlanoNoPan: [] })).toEqual([]);
  });
});

describe('D-193 · limites lidos do padrão e ajustados por cliente', () => {
  const CONTEUDO = {
    tipo: 'alertas',
    itens: [
      { id: 'mortalidade', limite: '> 2 % ao ano (12 meses)' },
      { id: 'estoque', limite: 'dura < 10 dias' },
    ],
  };

  it('interpreta os limites publicados no padrão de alertas', () => {
    expect(limitesDoPadraoDeAlertas(CONTEUDO)).toEqual(LIMITES);
    expect(limitesDoPadraoDeAlertas({ tipo: 'alertas', itens: [] })).toBeNull();
    expect(limitesDoPadraoDeAlertas({ tipo: 'saude' })).toBeNull();
  });

  it('aplica só os ajustes válidos do cliente e ignora o resto', () => {
    expect(
      aplicarAjustesDosLimites(LIMITES, {
        'mortalidade.percentual': 3,
        'mortalidade.janela_dias': 180,
        'estoque.dias': 7,
        desconhecido: 99,
      }),
    ).toEqual({
      mortalidade: { percentual: 3, janelaDias: 180 },
      estoque: { dias: 7 },
    });
    expect(aplicarAjustesDosLimites(LIMITES, { 'estoque.dias': 0 })).toEqual(LIMITES);
  });
});
