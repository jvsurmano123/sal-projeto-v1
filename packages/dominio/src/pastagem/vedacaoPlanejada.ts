import { contarDiasEntre, type DiaDaFazenda } from '../compartilhado/datas.ts';
import { marcar } from '../compartilhado/marca.ts';

export type PeriodoDeVedacao = { readonly inicio: DiaDaFazenda; readonly fim: DiaDaFazenda };

export type SituacaoDaVedacaoPlanejada = 'sem_planejamento' | 'em_aberto' | 'cumprida' | 'parcial';

export type ComparacaoDaVedacaoPlanejada = {
  readonly situacao: SituacaoDaVedacaoPlanejada;
  readonly diasPlanejados: number;
  readonly diasRealizados: number;
};

const MILISSEGUNDOS_POR_DIA = 86_400_000;
const TAMANHO_DO_DIA_ISO = 10;

export function compararVedacaoPlanejada(
  planejada: PeriodoDeVedacao | null,
  realizadas: ReadonlyArray<PeriodoDeVedacao>,
): ComparacaoDaVedacaoPlanejada {
  if (planejada === null) {
    return { situacao: 'sem_planejamento', diasPlanejados: 0, diasRealizados: 0 };
  }
  const diasPlanejados = contarDiasEntre(planejada.inicio, planejada.fim) + 1;
  const diasRealizados = Array.from({ length: diasPlanejados }, (_, indice) =>
    somarDias(planejada.inicio, indice),
  ).filter((dia) => realizadas.some((periodo) => cobre(periodo, dia))).length;
  return {
    situacao: situacaoDaVedacao(diasPlanejados, diasRealizados),
    diasPlanejados,
    diasRealizados,
  };
}

function situacaoDaVedacao(planejados: number, realizados: number): SituacaoDaVedacaoPlanejada {
  if (realizados === 0) return 'em_aberto';
  return realizados >= planejados ? 'cumprida' : 'parcial';
}

function cobre(periodo: PeriodoDeVedacao, dia: DiaDaFazenda): boolean {
  return periodo.inicio <= dia && dia <= periodo.fim;
}

function somarDias(inicio: DiaDaFazenda, dias: number): DiaDaFazenda {
  const instante = Date.parse(`${inicio}T00:00:00Z`) + dias * MILISSEGUNDOS_POR_DIA;
  return marcar<string, 'DiaDaFazenda'>(new Date(instante).toISOString().slice(0, TAMANHO_DO_DIA_ISO));
}
