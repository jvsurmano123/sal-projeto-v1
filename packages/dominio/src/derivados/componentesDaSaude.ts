import { contarDiasEntre, type DiaDaFazenda } from '../compartilhado/datas.ts';
import { NOTA_MAXIMA_DO_NPS } from '../gestao/index.ts';
import {
  NOTA_MAXIMA,
  type AreaDaSaude,
  type EstadoDoIndicador,
  type NotasDosComponentes,
  type ParametrosDaSaude,
} from './saude.ts';

const PARTES_DA_ROTINA = 2;

export type AlertaAbertoParaSaude = { readonly gravidade: 'critico' | 'atencao' };

export type AcaoAbertaParaSaude = { readonly prazo: DiaDaFazenda };

export type IndicadorRealizado = {
  readonly area: AreaDaSaude;
  readonly estado: EstadoDoIndicador;
  readonly peso: number;
};

export type EntradaDosComponentesDaSaude = {
  readonly hoje: DiaDaFazenda;
  readonly ultimoLancamentoEm: DiaDaFazenda | null;
  readonly alertas: ReadonlyArray<AlertaAbertoParaSaude>;
  readonly acoesAbertas: ReadonlyArray<AcaoAbertaParaSaude>;
  readonly indicadores: ReadonlyArray<IndicadorRealizado>;
  readonly notaDoNps: number | null;
  readonly parametros: ParametrosDaSaude;
};

function desperdicioDosAlertas(alertas: ReadonlyArray<AlertaAbertoParaSaude>, parametros: ParametrosDaSaude): number {
  const criticos = alertas.filter((alerta) => alerta.gravidade === 'critico').length * parametros.alertaCritico;
  const atencao = alertas.filter((alerta) => alerta.gravidade === 'atencao').length * parametros.alertaDeAtencao;
  return Math.max(0, NOTA_MAXIMA - criticos - atencao);
}

function pontualidadeDosLancamentos(diasSemLancar: number, parametros: ParametrosDaSaude): number {
  if (diasSemLancar <= parametros.diasDeLancamentoEmDia) return NOTA_MAXIMA;
  if (diasSemLancar >= parametros.diasSemLancamentoZeramARotina) return 0;
  const janela = parametros.diasSemLancamentoZeramARotina - parametros.diasDeLancamentoEmDia;
  return Math.round((NOTA_MAXIMA * (parametros.diasSemLancamentoZeramARotina - diasSemLancar)) / janela);
}

function disciplinaDasAcoes(
  acoesAbertas: ReadonlyArray<AcaoAbertaParaSaude>,
  hoje: DiaDaFazenda,
  parametros: ParametrosDaSaude,
): number {
  const vencidas = acoesAbertas.filter((acao) => acao.prazo < hoje).length;
  return Math.max(0, NOTA_MAXIMA - vencidas * parametros.acaoVencida);
}

export function notaDosAlertas(alertas: ReadonlyArray<AlertaAbertoParaSaude>, parametros: ParametrosDaSaude): number {
  return desperdicioDosAlertas(alertas, parametros);
}

export function notaDaRotina(entrada: EntradaDosComponentesDaSaude): number | null {
  if (entrada.ultimoLancamentoEm === null) return null;
  const lancamentos = pontualidadeDosLancamentos(
    contarDiasEntre(entrada.ultimoLancamentoEm, entrada.hoje),
    entrada.parametros,
  );
  const acoes = disciplinaDasAcoes(entrada.acoesAbertas, entrada.hoje, entrada.parametros);
  return Math.round((lancamentos + acoes) / PARTES_DA_ROTINA);
}

export function notaDosResultados(indicadores: ReadonlyArray<IndicadorRealizado>): number | null {
  const total = indicadores.reduce((soma, indicador) => soma + indicador.peso, 0);
  if (total <= 0) return null;
  const cumpridos = indicadores
    .filter((indicador) => indicador.estado === 'ok')
    .reduce((soma, indicador) => soma + indicador.peso, 0);
  return Math.round((NOTA_MAXIMA * cumpridos) / total);
}

export function notaDaSatisfacao(notaDoNps: number | null): number | null {
  if (notaDoNps === null || !Number.isFinite(notaDoNps)) return null;
  const nota = Math.min(Math.max(notaDoNps, 0), NOTA_MAXIMA_DO_NPS);
  return Math.round((NOTA_MAXIMA * nota) / NOTA_MAXIMA_DO_NPS);
}

export function notasDosComponentes(entrada: EntradaDosComponentesDaSaude): NotasDosComponentes {
  const rotina = notaDaRotina(entrada);
  const resultados = notaDosResultados(entrada.indicadores);
  const satisfacao = notaDaSatisfacao(entrada.notaDoNps);
  return {
    alertas: notaDosAlertas(entrada.alertas, entrada.parametros),
    ...(rotina === null ? {} : { rotina }),
    ...(resultados === null ? {} : { resultados }),
    ...(satisfacao === null ? {} : { satisfacao }),
  };
}
