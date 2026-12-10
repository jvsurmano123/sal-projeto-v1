import { contarDiasEntre } from '../../compartilhado/datas.ts';
import type { DiaDaFazenda } from '../../compartilhado/datas.ts';
import type { AlertaEsperado, LimitesDosAlertas, MorteParaAlerta } from '../tipos.ts';

const FORMATO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const PORCENTAGEM = 100;

function formatar(valor: number): string {
  return FORMATO.format(valor);
}

function mortesNaJanela(mortes: ReadonlyArray<MorteParaAlerta>, hoje: DiaDaFazenda, janelaDias: number): number {
  return mortes
    .filter((morte) => {
      const dias = contarDiasEntre(morte.diaFato, hoje);
      return dias >= 0 && dias <= janelaDias;
    })
    .reduce((soma, morte) => soma + morte.cabecas, 0);
}

export function mortalidadeAnormal({
  mortes,
  rebanho,
  hoje,
  limites,
}: {
  readonly mortes: ReadonlyArray<MorteParaAlerta>;
  readonly rebanho: number;
  readonly hoje: DiaDaFazenda;
  readonly limites: LimitesDosAlertas | null;
}): ReadonlyArray<AlertaEsperado> {
  if (limites === null || rebanho <= 0) return [];
  const total = mortesNaJanela(mortes, hoje, limites.mortalidade.janelaDias);
  if (total === 0) return [];
  const taxa = (total / rebanho) * PORCENTAGEM;
  if (taxa <= limites.mortalidade.percentual) return [];
  return [
    {
      tipo: 'mortalidade_anormal',
      origemId: null,
      gravidade: 'critico',
      titulo: 'Mortalidade anormal',
      detalhe: `Mortalidade de ${formatar(taxa)}% em ${String(limites.mortalidade.janelaDias)} dias, acima do limite de ${formatar(limites.mortalidade.percentual)}%`,
    },
  ];
}
