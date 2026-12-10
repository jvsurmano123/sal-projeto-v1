import { describe, expect, it } from 'vitest';
import { diaDeTeste } from '../testes/index.ts';
import {
  notaDaRotina,
  notaDaSatisfacao,
  notaDosAlertas,
  notaDosResultados,
  notasDosComponentes,
  padraoDaSaudeDeConteudo,
  PARAMETROS_INICIAIS_DA_SAUDE,
  PADRAO_DA_SAUDE_INICIAL,
  type EntradaDosComponentesDaSaude,
  type ParametrosDaSaude,
} from './index.ts';

const HOJE = diaDeTeste('2026-12-10');
const PARAMETROS = PARAMETROS_INICIAIS_DA_SAUDE;

function rotina({
  dias = 0,
  acoes = [],
  parametros = PARAMETROS,
}: {
  readonly dias?: number;
  readonly acoes?: ReadonlyArray<{ readonly prazo: ReturnType<typeof diaDeTeste> }>;
  readonly parametros?: ParametrosDaSaude;
}) {
  const ultimo = diaDeTeste(
    new Date(Date.parse('2026-12-10T00:00:00.000Z') - dias * 86_400_000).toISOString().slice(0, 10),
  );
  return notaDaRotina({
    hoje: HOJE,
    ultimoLancamentoEm: ultimo,
    alertas: [],
    acoesAbertas: acoes,
    indicadores: [],
    notaDoNps: null,
    parametros,
  });
}

describe('D-1020 · nota dos alertas abertos pesados pela gravidade', () => {
  it('sem alerta aberto, o componente vale 100', () => {
    expect(notaDosAlertas([], PARAMETROS)).toBe(100);
  });

  it('cada alerta crítico tira 20 e cada alerta de atenção tira 8', () => {
    expect(notaDosAlertas([{ gravidade: 'critico' }], PARAMETROS)).toBe(80);
    expect(
      notaDosAlertas([{ gravidade: 'critico' }, { gravidade: 'critico' }, { gravidade: 'atencao' }], PARAMETROS),
    ).toBe(52);
  });

  it('a nota não fica negativa', () => {
    const criticos = Array.from({ length: 6 }, () => ({ gravidade: 'critico' as const }));
    expect(notaDosAlertas(criticos, PARAMETROS)).toBe(0);
  });
});

describe('D-1020 · nota da rotina pelos lançamentos e pelas ações', () => {
  it('lançamento de hoje e nenhuma ação vencida valem 100', () => {
    expect(rotina({})).toBe(100);
  });

  it('oito dias sem lançar caem pela metade', () => {
    expect(rotina({ dias: 8 })).toBe(77);
  });

  it('quinze dias sem lançar zeram a parte dos lançamentos', () => {
    expect(rotina({ dias: 15 })).toBe(50);
  });

  it('cada ação vencida tira 20 da parte das ações', () => {
    const vencida = diaDeTeste('2026-12-09');
    expect(rotina({ acoes: [{ prazo: vencida }, { prazo: vencida }] })).toBe(80);
  });

  it('sem lançamento, a rotina não tem base', () => {
    const entrada: EntradaDosComponentesDaSaude = {
      hoje: HOJE,
      ultimoLancamentoEm: null,
      alertas: [],
      acoesAbertas: [],
      indicadores: [],
      notaDoNps: null,
      parametros: PARAMETROS,
    };
    expect(notaDaRotina(entrada)).toBeNull();
  });

  it('os parâmetros vêm do padrão, não do código', () => {
    const apertado = { ...PARAMETROS, diasDeLancamentoEmDia: 0, diasSemLancamentoZeramARotina: 4 };
    expect(rotina({ dias: 2, parametros: apertado })).toBe(75);
  });
});

describe('D-1020 · nota dos resultados pelas faixas cumpridas', () => {
  it('só conta o peso das faixas na meta', () => {
    expect(
      notaDosResultados([
        { area: 'rebanho', estado: 'ok', peso: 60 },
        { area: 'nutricao', estado: 'warning', peso: 25 },
        { area: 'sanidade', estado: 'danger', peso: 15 },
      ]),
    ).toBe(60);
  });

  it('sem indicador realizado, o componente não existe', () => {
    expect(notaDosResultados([])).toBeNull();
  });
});

describe('D-1020 · nota da satisfação pela nota do NPS', () => {
  it('a nota 0 a 10 vira 0 a 100', () => {
    expect(notaDaSatisfacao(7)).toBe(70);
    expect(notaDaSatisfacao(10)).toBe(100);
    expect(notaDaSatisfacao(0)).toBe(0);
  });

  it('sem resposta, o componente não existe', () => {
    expect(notaDaSatisfacao(null)).toBeNull();
  });
});

describe('D-988 · o conjunto de componentes ignora o que não tem base', () => {
  it('sem metas e sem NPS, só alertas e rotina entram na conta', () => {
    const notas = notasDosComponentes({
      hoje: HOJE,
      ultimoLancamentoEm: HOJE,
      alertas: [{ gravidade: 'atencao' }],
      acoesAbertas: [],
      indicadores: [],
      notaDoNps: null,
      parametros: PARAMETROS,
    });
    expect(notas).toEqual({ alertas: 92, rotina: 100 });
  });
});

describe('D-941 · o padrão de saúde publicado é lido do conteúdo', () => {
  const CONTEUDO_DO_PADRAO = {
    tipo: 'saude',
    pesos: [
      { id: 'resultados', rotulo: 'Resultados', percentual: 40, restricao: '' },
      { id: 'alertas', rotulo: 'Alertas', percentual: 25, restricao: '' },
      { id: 'rotina', rotulo: 'Rotina', percentual: 25, restricao: '' },
      { id: 'satisfacao', rotulo: 'Satisfação', percentual: 10, restricao: 'só gestor e diretoria veem' },
    ],
    faixas: { verde: 70, amarelo: 40 },
    parametros: {
      alertaCritico: 20,
      alertaDeAtencao: 8,
      diasDeLancamentoEmDia: 2,
      diasSemLancamentoZeramARotina: 15,
      acaoVencida: 20,
    },
    tempos: [],
    capacidades: [],
  };

  it('lê pesos, faixas e parâmetros da versão publicada', () => {
    expect(padraoDaSaudeDeConteudo(CONTEUDO_DO_PADRAO)).toEqual({
      pesos: { resultados: 40, alertas: 25, rotina: 25, satisfacao: 10 },
      faixas: { verde: 70, amarelo: 40 },
      parametros: {
        alertaCritico: 20,
        alertaDeAtencao: 8,
        diasDeLancamentoEmDia: 2,
        diasSemLancamentoZeramARotina: 15,
        acaoVencida: 20,
      },
    });
  });

  it('sem faixas e sem parâmetros, usa os iniciais publicados', () => {
    expect(padraoDaSaudeDeConteudo({ ...CONTEUDO_DO_PADRAO, faixas: undefined, parametros: undefined })).toEqual({
      pesos: PADRAO_DA_SAUDE_INICIAL.pesos,
      faixas: PADRAO_DA_SAUDE_INICIAL.faixas,
      parametros: PADRAO_DA_SAUDE_INICIAL.parametros,
    });
  });

  it('pesos que não somam 100, componente faltando ou tipo errado não viram padrão', () => {
    expect(
      padraoDaSaudeDeConteudo({
        ...CONTEUDO_DO_PADRAO,
        pesos: CONTEUDO_DO_PADRAO.pesos.map((peso) => ({ ...peso, percentual: 30 })),
      }),
    ).toBeNull();
    expect(padraoDaSaudeDeConteudo({ ...CONTEUDO_DO_PADRAO, pesos: CONTEUDO_DO_PADRAO.pesos.slice(0, 3) })).toBeNull();
    expect(padraoDaSaudeDeConteudo({ ...CONTEUDO_DO_PADRAO, tipo: 'alertas' })).toBeNull();
  });

  it('faixas invertidas caem nas iniciais', () => {
    expect(padraoDaSaudeDeConteudo({ ...CONTEUDO_DO_PADRAO, faixas: { verde: 30, amarelo: 60 } })?.faixas).toEqual(
      PADRAO_DA_SAUDE_INICIAL.faixas,
    );
  });
});
