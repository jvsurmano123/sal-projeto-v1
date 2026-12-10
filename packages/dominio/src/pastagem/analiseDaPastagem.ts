const PERCENTUAL = 100;

export type PastoParaAnalise = {
  readonly areaHa: number;
  readonly areaEfetivaHa: number;
  readonly infestacao: number | null;
};

export type FaixasDaEficiencia = { readonly boa: number; readonly media: number };

export type FaixaDaEficiencia = 'boa' | 'media' | 'baixa';

export type AnaliseDaPastagem = {
  readonly eficienciaDeArea: number | null;
  readonly faixaDaEficiencia: FaixaDaEficiencia | null;
  readonly mediaDeInfestacao: number | null;
  readonly pastosComAvaliacao: number;
  readonly pastosSemAvaliacao: number;
};

export function analisarPastagens(
  pastos: ReadonlyArray<PastoParaAnalise>,
  faixas: FaixasDaEficiencia,
): AnaliseDaPastagem {
  const eficiencia = eficienciaDeArea(pastos);
  const comAvaliacao = pastos.flatMap((pasto) => (pasto.infestacao === null ? [] : [pasto.infestacao]));
  return {
    eficienciaDeArea: eficiencia,
    faixaDaEficiencia: eficiencia === null ? null : faixaDaEficiencia(eficiencia, faixas),
    mediaDeInfestacao: comAvaliacao.length === 0 ? null : media(comAvaliacao),
    pastosComAvaliacao: comAvaliacao.length,
    pastosSemAvaliacao: pastos.length - comAvaliacao.length,
  };
}

function eficienciaDeArea(pastos: ReadonlyArray<PastoParaAnalise>): number | null {
  const areaTotal = pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0);
  if (areaTotal === 0) return null;
  const areaEfetiva = pastos.reduce((soma, pasto) => soma + pasto.areaEfetivaHa, 0);
  return (areaEfetiva / areaTotal) * PERCENTUAL;
}

function faixaDaEficiencia(percentual: number, faixas: FaixasDaEficiencia): FaixaDaEficiencia {
  if (percentual >= faixas.boa) return 'boa';
  if (percentual >= faixas.media) return 'media';
  return 'baixa';
}

function media(valores: ReadonlyArray<number>): number {
  return valores.reduce((soma, valor) => soma + valor, 0) / valores.length;
}
