import {
  balancoForrageiroMensal,
  capacidadeDeSuporteDaFazenda,
  cargaSuporteMensal,
  criarHectares,
  pesoVivoDosLotesPorMes,
  type AreaIntegradaNoBalanco,
  type BalancoForrageiroMensal,
  type CalendarioDasEpocas,
  type EntradaDoPlanoTatico,
  type LoteNoBalanco,
  type MesDaCargaSuporte,
  type ParametrosDeManejo,
  type Resultado,
  type TabelaDeUaDeReferencia,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { PastoCalculado } from '../pastagem/pastosDaLotacao.ts';

export type LeitorDasAreasDoBalanco = (
  fazendaId: string,
) => Promise<Resultado<ReadonlyArray<AreaIntegradaNoBalanco>, FalhaDeConexao>>;

export type MensalDoPlanejamento = {
  readonly balancoMensal: BalancoForrageiroMensal;
  readonly cargaSuporteMensal: ReadonlyArray<MesDaCargaSuporte> | null;
};

export type EntradaDoMensal = {
  readonly calendario: CalendarioDasEpocas;
  readonly manejo: ParametrosDeManejo;
  readonly calculados: ReadonlyArray<PastoCalculado>;
  readonly lotes: ReadonlyArray<LoteNoBalanco>;
  readonly tabelaDeUa: TabelaDeUaDeReferencia;
  readonly areasIntegradas: ReadonlyArray<AreaIntegradaNoBalanco>;
  readonly entradasDoPlanoTatico: ReadonlyArray<EntradaDoPlanoTatico>;
};

export function mensalDoPlanejamento(entrada: EntradaDoMensal): MensalDoPlanejamento {
  const pastos = entrada.calculados.map(({ naLotacao }) => naLotacao);
  return {
    balancoMensal: balancoForrageiroMensal({
      calendario: entrada.calendario,
      manejo: entrada.manejo,
      pastos,
      lotes: entrada.lotes,
      areasIntegradas: entrada.areasIntegradas,
      entradasDoPlanoTatico: entrada.entradasDoPlanoTatico,
      tabelaDeUa: entrada.tabelaDeUa,
    }),
    cargaSuporteMensal: cargaMensal(entrada, pastos),
  };
}

function cargaMensal(
  entrada: EntradaDoMensal,
  pastos: ReadonlyArray<PastoCalculado['naLotacao']>,
): ReadonlyArray<MesDaCargaSuporte> | null {
  const suporte = capacidadeDeSuporteDaFazenda(pastos);
  const area = criarHectares(pastos.reduce((soma, pasto) => soma + pasto.areaEfetiva, 0));
  if (!suporte.ok || !area.ok) return null;
  return cargaSuporteMensal({
    suporte: suporte.valor,
    calendario: entrada.calendario,
    areaEfetiva: area.valor,
    pesoVivoPorMes: pesoVivoDosLotesPorMes(entrada.lotes, entrada.tabelaDeUa),
    faixas: entrada.manejo.faixasDeLotacao,
  });
}
