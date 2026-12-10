import { contarDiasEntre, type DiaDaFazenda } from '../compartilhado/datas.ts';

export const COMPONENTES_DA_SAUDE = ['resultados', 'alertas', 'rotina', 'satisfacao'] as const;

export type ComponenteDaSaude = (typeof COMPONENTES_DA_SAUDE)[number];

export const AREAS_DA_SAUDE = ['nutricao', 'pastagem', 'sanidade', 'rebanho', 'rotina'] as const;

export type AreaDaSaude = (typeof AREAS_DA_SAUDE)[number];

export type PesosDaSaude = Readonly<Record<ComponenteDaSaude, number>>;

export type FaixasDaSaude = { readonly verde: number; readonly amarelo: number };

export type ParametrosDaSaude = {
  readonly alertaCritico: number;
  readonly alertaDeAtencao: number;
  readonly diasDeLancamentoEmDia: number;
  readonly diasSemLancamentoZeramARotina: number;
  readonly acaoVencida: number;
};

export type EstadoDaSaude = 'verde' | 'amarelo' | 'vermelho' | 'sem_base';

export type EstadoDaArea = EstadoDaSaude;

export type FaixaDaSaude = EstadoDaSaude | 'em_implantacao';

export type AreasDaSaude = Readonly<Record<AreaDaSaude, EstadoDaArea>>;

export type NotasDosComponentes = Readonly<Partial<Record<ComponenteDaSaude, number>>>;

export type SituacaoDaSaude = 'calculada' | 'sem_nota' | 'em_implantacao';

export const NOTA_MAXIMA = 100;

export const DIAS_DE_IMPLANTACAO = 30;

export const VERSAO_REGRA_DA_SAUDE = '1';

export const PESOS_INICIAIS_DA_SAUDE = {
  resultados: 40,
  alertas: 25,
  rotina: 25,
  satisfacao: 10,
} as const satisfies PesosDaSaude;

export const FAIXAS_INICIAIS_DA_SAUDE = { verde: 70, amarelo: 40 } as const satisfies FaixasDaSaude;

export const PARAMETROS_INICIAIS_DA_SAUDE = {
  alertaCritico: 20,
  alertaDeAtencao: 8,
  diasDeLancamentoEmDia: 2,
  diasSemLancamentoZeramARotina: 15,
  acaoVencida: 20,
} as const satisfies ParametrosDaSaude;

export type EntradaDaSaudeDoCliente = {
  readonly hoje: DiaDaFazenda;
  readonly primeiroLancamentoEm: DiaDaFazenda | null;
  readonly notas: NotasDosComponentes;
  readonly pesos: PesosDaSaude;
  readonly faixas: FaixasDaSaude;
  readonly areas?: Readonly<Partial<Record<AreaDaSaude, EstadoDaArea>>>;
};

export type SaudeDoCliente = {
  readonly situacao: SituacaoDaSaude;
  readonly nota: number | null;
  readonly notaSemSatisfacao: number | null;
  readonly faixa: FaixaDaSaude;
  readonly faixaSemSatisfacao: FaixaDaSaude;
  readonly areas: AreasDaSaude;
  readonly componentes: NotasDosComponentes;
  readonly regraVersao: string;
};

export type EstadoDoIndicador = 'ok' | 'warning' | 'danger';

const ESTADO_DA_AREA: Readonly<Record<EstadoDoIndicador, EstadoDaArea>> = {
  ok: 'verde',
  warning: 'amarelo',
  danger: 'vermelho',
};

const ORDEM_DO_ESTADO: Readonly<Record<EstadoDaArea, number>> = {
  sem_base: 0,
  verde: 1,
  amarelo: 2,
  vermelho: 3,
};

const ORDEM_DA_FAIXA: Readonly<Record<FaixaDaSaude, number>> = {
  sem_base: 0,
  em_implantacao: 1,
  verde: 2,
  amarelo: 3,
  vermelho: 4,
};

const COMPONENTE_SEM_SATISFACAO: ComponenteDaSaude = 'satisfacao';

const AREAS_SEM_BASE: AreasDaSaude = {
  nutricao: 'sem_base',
  pastagem: 'sem_base',
  sanidade: 'sem_base',
  rebanho: 'sem_base',
  rotina: 'sem_base',
};

function notaValida(nota: number | undefined): nota is number {
  return nota !== undefined && Number.isFinite(nota) && nota >= 0 && nota <= NOTA_MAXIMA;
}

function notasDisponiveis(notas: NotasDosComponentes): ReadonlyArray<readonly [ComponenteDaSaude, number]> {
  return COMPONENTES_DA_SAUDE.flatMap((componente) => {
    const nota = notas[componente];
    return notaValida(nota) ? ([[componente, nota]] as const) : [];
  });
}

function ponderar(disponiveis: ReadonlyArray<readonly [ComponenteDaSaude, number]>, pesos: PesosDaSaude): number {
  const total = disponiveis.reduce((soma, [componente]) => soma + pesos[componente], 0);
  if (total === 0) return 0;
  const pontos = disponiveis.reduce((soma, [componente, nota]) => soma + nota * pesos[componente], 0);
  return Math.round(pontos / total);
}

function faixaDa(nota: number | null, faixas: FaixasDaSaude): EstadoDaArea {
  if (nota === null) return 'sem_base';
  if (nota >= faixas.verde) return 'verde';
  if (nota >= faixas.amarelo) return 'amarelo';
  return 'vermelho';
}

function areasComBase(areas: EntradaDaSaudeDoCliente['areas']): AreasDaSaude {
  return { ...AREAS_SEM_BASE, ...areas };
}

function aindaEmImplantacao(entrada: EntradaDaSaudeDoCliente): boolean {
  if (entrada.primeiroLancamentoEm === null) return true;
  return contarDiasEntre(entrada.primeiroLancamentoEm, entrada.hoje) < DIAS_DE_IMPLANTACAO;
}

function semCalculo(situacao: SituacaoDaSaude, faixa: FaixaDaSaude, areas: AreasDaSaude): SaudeDoCliente {
  return {
    situacao,
    nota: null,
    notaSemSatisfacao: null,
    faixa,
    faixaSemSatisfacao: faixa,
    areas,
    componentes: {},
    regraVersao: VERSAO_REGRA_DA_SAUDE,
  };
}

function calculada(
  entrada: EntradaDaSaudeDoCliente,
  disponiveis: ReadonlyArray<readonly [ComponenteDaSaude, number]>,
  areas: AreasDaSaude,
): SaudeDoCliente {
  const nota = ponderar(disponiveis, entrada.pesos);
  const semSatisfacao = disponiveis.filter(([componente]) => componente !== COMPONENTE_SEM_SATISFACAO);
  const notaSemSatisfacao = semSatisfacao.length === 0 ? null : ponderar(semSatisfacao, entrada.pesos);
  return {
    situacao: 'calculada',
    nota,
    notaSemSatisfacao,
    faixa: faixaDa(nota, entrada.faixas),
    faixaSemSatisfacao: faixaDa(notaSemSatisfacao, entrada.faixas),
    areas,
    componentes: Object.fromEntries(disponiveis),
    regraVersao: VERSAO_REGRA_DA_SAUDE,
  };
}

export function piorEstadoDaArea(estados: ReadonlyArray<EstadoDaArea>): EstadoDaArea {
  const pior = estados.reduce<EstadoDaArea | null>(
    (atual, candidato) => (atual === null || ORDEM_DO_ESTADO[candidato] > ORDEM_DO_ESTADO[atual] ? candidato : atual),
    null,
  );
  return pior ?? 'sem_base';
}

export function piorFaixaDaSaude(faixas: ReadonlyArray<FaixaDaSaude>): FaixaDaSaude {
  const pior = faixas.reduce<FaixaDaSaude | null>(
    (atual, candidato) => (atual === null || ORDEM_DA_FAIXA[candidato] > ORDEM_DA_FAIXA[atual] ? candidato : atual),
    null,
  );
  return pior ?? 'sem_base';
}

export function estadoDaArea(estados: ReadonlyArray<EstadoDoIndicador>): EstadoDaArea {
  return piorEstadoDaArea(estados.map((estado) => ESTADO_DA_AREA[estado]));
}

export function areasDosIndicadores(
  indicadores: ReadonlyArray<{ readonly area: AreaDaSaude; readonly estado: EstadoDoIndicador }>,
): AreasDaSaude {
  const daArea = (area: AreaDaSaude) =>
    estadoDaArea(indicadores.filter((indicador) => indicador.area === area).map((indicador) => indicador.estado));
  return {
    nutricao: daArea('nutricao'),
    pastagem: daArea('pastagem'),
    sanidade: daArea('sanidade'),
    rebanho: daArea('rebanho'),
    rotina: daArea('rotina'),
  };
}

export function calcularSaudeDoCliente(entrada: EntradaDaSaudeDoCliente): SaudeDoCliente {
  const areas = areasComBase(entrada.areas);
  if (aindaEmImplantacao(entrada)) return semCalculo('em_implantacao', 'em_implantacao', areas);
  const disponiveis = notasDisponiveis(entrada.notas);
  if (disponiveis.length === 0) return semCalculo('sem_nota', 'sem_base', areas);
  return calculada(entrada, disponiveis, areas);
}
