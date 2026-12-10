import {
  balancoForrageiroMensal,
  balancoForrageiroPorEpoca,
  capacidadeDeSuporteDaFazenda,
  cargaSuporteMensal,
  criarHectares,
  pesoVivoDosLotesPorMes,
  sucesso,
  type AreaIntegradaNoBalanco,
  type BalancoForrageiro,
  type BalancoForrageiroMensal,
  type CalendarioDasEpocas,
  type LoteNoBalanco,
  type MesDaCargaSuporte,
  type ParametrosDeManejo,
  type Resultado,
  type TabelaDeUaDeReferencia,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { PastoCalculado } from '../pastagem/pastosDaLotacao.ts';
import {
  entradasDoPlanoTaticoNoBalanco,
  type EntradaPublicadaDoPlanoTatico,
  type LeitorDoPlanoTaticoDoBalanco,
} from './planoTaticoDoBalanco.ts';

export type LeitorDasAreasDoBalanco = (
  fazendaId: string,
) => Promise<Resultado<ReadonlyArray<AreaIntegradaNoBalanco>, FalhaDeConexao>>;

export type LeitoresDosExtrasDoPlanejamento = {
  readonly areasIntegradas?: LeitorDasAreasDoBalanco | undefined;
  readonly planoTatico?: LeitorDoPlanoTaticoDoBalanco | undefined;
};

export type ExtrasDoPlanejamento = {
  readonly areasIntegradas: ReadonlyArray<AreaIntegradaNoBalanco>;
  readonly planoTatico: ReadonlyArray<EntradaPublicadaDoPlanoTatico>;
};

export type MensalDoPlanejamento = {
  readonly balancoMensal: BalancoForrageiroMensal;
  readonly cargaSuporteMensal: ReadonlyArray<MesDaCargaSuporte> | null;
};

export type BalancosDoPlanejamento = MensalDoPlanejamento & { readonly balanco: BalancoForrageiro };

export type EntradaDosBalancos = {
  readonly calendario: CalendarioDasEpocas;
  readonly manejo: ParametrosDeManejo;
  readonly calculados: ReadonlyArray<PastoCalculado>;
  readonly lotes: ReadonlyArray<LoteNoBalanco>;
  readonly tabelaDeUa: TabelaDeUaDeReferencia;
  readonly extras: ExtrasDoPlanejamento;
};

export async function lerExtrasDoPlanejamento(
  leitores: LeitoresDosExtrasDoPlanejamento,
  fazendaId: string,
  ano: number,
): Promise<Resultado<ExtrasDoPlanejamento, FalhaDeConexao>> {
  const [areas, plano] = await Promise.all([
    leitores.areasIntegradas?.(fazendaId) ?? sucesso([]),
    leitores.planoTatico?.(fazendaId, ano) ?? sucesso([]),
  ]);
  if (!areas.ok) return areas;
  if (!plano.ok) return plano;
  return sucesso({ areasIntegradas: areas.valor, planoTatico: plano.valor });
}

export function balancosDoPlanejamento(entrada: EntradaDosBalancos): BalancosDoPlanejamento {
  const pastos = entrada.calculados.map(({ naLotacao }) => naLotacao);
  const comum = { calendario: entrada.calendario, manejo: entrada.manejo, pastos, lotes: entrada.lotes };
  return {
    balanco: balancoForrageiroPorEpoca({ ...comum, tabelaDeUa: entrada.tabelaDeUa }),
    balancoMensal: balancoForrageiroMensal({
      ...comum,
      areasIntegradas: entrada.extras.areasIntegradas,
      entradasDoPlanoTatico: entradasDoPlanoTaticoNoBalanco(entrada.extras.planoTatico, entrada.calendario),
      tabelaDeUa: entrada.tabelaDeUa,
    }),
    cargaSuporteMensal: cargaMensal(entrada, pastos),
  };
}

function cargaMensal(
  entrada: EntradaDosBalancos,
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
