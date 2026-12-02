import {
  avaliarTamanhoDoLote,
  capacidadeDeSuporteDaFazenda,
  cargaSuporteDaFazenda,
  estaVedadoNoDia,
  falha,
  lotacaoDoPasto,
  paraUaPorHectare,
  percentualDeLotesAdequados,
  percentualDePastosDentroDoSuporte,
  pesoMedioPonderado,
  saldoEmCabecas,
  sucesso,
  VERSAO_REGRA_DA_LOTACAO,
  type DiaDaFazenda,
  type Epoca,
  type ErroDaLotacaoDaFazenda,
  type ErroDeLotesAdequados,
  type ErroDePastosDentroDoSuporte,
  type FaixasDeLotacao,
  type Fuso,
  type LotacaoDaFazenda,
  type LotacaoDoPasto,
  type LotesAdequados,
  type OrigemDoPeso,
  type PastoNaLotacao,
  type PastosDentroDoSuporte,
  type RecomendacaoDaLotacao,
  type ReferenciaDaLotacao,
  type Resultado,
  type SuporteNasEpocas,
  type UaPorHectare,
  type VersoesUsadas,
} from '@central/dominio';
import type { MetasDaLotacao, PadroesVigentes } from './portas.ts';
import { avisosDaConsulta, cabecasNoPasto, type AvisoDaConsulta } from './avisosDaLotacao.ts';
import type { GadoDoLoteAtivo, PastoCalculado, PastoDaConsulta } from './pastosDaLotacao.ts';

export type FazendaDaLotacao = { readonly id: string; readonly fuso: Fuso };

export type ReferenciaDaConsulta = { readonly dia: DiaDaFazenda; readonly epoca: Epoca };

export type UaDoPasto =
  | { readonly situacao: 'calculada'; readonly carga: UaPorHectare; readonly suporte: UaPorHectare }
  | { readonly situacao: 'vazio'; readonly suporte: UaPorHectare }
  | { readonly situacao: 'fora_da_conta' };

type IdentificacaoDoPasto = { readonly pastoId: string; readonly nome: string; readonly retiroId: string };

export type LotacaoDoPastoCalculada = IdentificacaoDoPasto & {
  readonly situacao: 'calculada';
  readonly suporteNasEpocas: SuporteNasEpocas;
  readonly lotacao: LotacaoDoPasto;
  readonly emUaPorHectare: UaDoPasto;
};

export type PastoARevisar = IdentificacaoDoPasto & { readonly situacao: 'sem_parametros'; readonly cabecas: number };

export type LotacaoDoPastoConsultada = LotacaoDoPastoCalculada | PastoARevisar;

export type SaldoDoConjunto =
  | { readonly situacao: 'calculado'; readonly cabecas: number; readonly origem: OrigemDoPeso }
  | { readonly situacao: 'sem_gado' };

export type LotacaoDoConjunto = LotacaoDaFazenda & {
  readonly suporteNasEpocas: SuporteNasEpocas;
  readonly emUaPorHectare: { readonly carga: UaPorHectare; readonly suporte: UaPorHectare };
  readonly saldoEmCabecas: SaldoDoConjunto;
};

export type LotacaoDoRetiro = {
  readonly retiroId: string;
  readonly lotacao: Resultado<LotacaoDoConjunto, ErroDaLotacaoDaFazenda>;
};

export type IndicadoresDaLotacao = {
  readonly pastosDentroDoSuporte: Resultado<PastosDentroDoSuporte, ErroDePastosDentroDoSuporte>;
  readonly lotesAdequados: Resultado<LotesAdequados, ErroDeLotesAdequados>;
};

export type ParametrosDaConsulta = { readonly faixas: FaixasDeLotacao; readonly metas: MetasDaLotacao };

export type LotacaoConsultada = {
  readonly referencia: ReferenciaDaConsulta;
  readonly parametros: ParametrosDaConsulta;
  readonly pastos: ReadonlyArray<LotacaoDoPastoConsultada>;
  readonly retiros: ReadonlyArray<LotacaoDoRetiro>;
  readonly fazenda: Resultado<LotacaoDoConjunto, ErroDaLotacaoDaFazenda>;
  readonly indicadores: IndicadoresDaLotacao;
  readonly pastosSemParametros: number;
  readonly avisos: ReadonlyArray<AvisoDaConsulta>;
  readonly versoesUsadas: VersoesUsadas;
};

export type ConteudoDaLotacao = {
  readonly lotacao: LotacaoConsultada;
  readonly recomendacao: RecomendacaoDaLotacao;
};

export type PartesDaLotacao = {
  readonly referencia: ReferenciaDaLotacao;
  readonly pastos: ReadonlyArray<PastoDaConsulta>;
  readonly gadoDosLotes: ReadonlyArray<GadoDoLoteAtivo>;
  readonly padroes: PadroesVigentes;
};

export function montarLotacaoConsultada(partes: PartesDaLotacao): LotacaoConsultada {
  const { referencia, pastos, padroes } = partes;
  const calculados = pastos.flatMap((pasto) => (pasto.situacao === 'calculado' ? [pasto] : []));
  const lotacoesDosPastos = calculados.map((pasto) => lotacaoDoPastoCalculada(pasto, referencia));
  return {
    referencia: { dia: referencia.dia, epoca: referencia.epoca },
    parametros: { faixas: referencia.faixas, metas: padroes.parametrosDeManejo.metas },
    pastos: pastos.map(
      (pasto) =>
        lotacoesDosPastos.find(({ pastoId }) => pastoId === pasto.pastoId) ?? aRevisar(pasto, partes.gadoDosLotes),
    ),
    retiros: [...new Set(pastos.map(({ retiroId }) => retiroId))].map((retiroId) => ({
      retiroId,
      lotacao: lotacaoDoConjunto(naLotacao(calculados.filter((pasto) => pasto.retiroId === retiroId)), referencia),
    })),
    fazenda: lotacaoDoConjunto(naLotacao(calculados), referencia),
    indicadores: indicadoresDaLotacao(
      lotacoesDosPastos.map(({ lotacao }) => lotacao),
      partes.gadoDosLotes,
      padroes.parametrosDeManejo,
    ),
    pastosSemParametros: pastos.length - calculados.length,
    avisos: avisosDaConsulta(pastos, partes.gadoDosLotes),
    versoesUsadas: versoesUsadas(padroes),
  };
}

function aRevisar(pasto: PastoDaConsulta, gadoDosLotes: ReadonlyArray<GadoDoLoteAtivo>): PastoARevisar {
  const { pastoId, nome, retiroId } = pasto;
  return { situacao: 'sem_parametros', pastoId, nome, retiroId, cabecas: cabecasNoPasto(pastoId, gadoDosLotes) };
}

function naLotacao(pastos: ReadonlyArray<PastoCalculado>): ReadonlyArray<PastoNaLotacao> {
  return pastos.map((pasto) => pasto.naLotacao);
}

function lotacaoDoPastoCalculada(pasto: PastoCalculado, referencia: ReferenciaDaLotacao): LotacaoDoPastoCalculada {
  const lotacao = lotacaoDoPasto(pasto.naLotacao, referencia);
  return {
    situacao: 'calculada',
    pastoId: pasto.pastoId,
    nome: pasto.nome,
    retiroId: pasto.retiroId,
    suporteNasEpocas: pasto.suporteNasEpocas,
    lotacao,
    emUaPorHectare: uaDoPasto(lotacao),
  };
}

function uaDoPasto(lotacao: LotacaoDoPasto): UaDoPasto {
  switch (lotacao.situacao) {
    case 'vedado':
      return { situacao: 'fora_da_conta' };
    case 'vazio':
      return { situacao: 'vazio', suporte: paraUaPorHectare(lotacao.suporte) };
    case 'ocupado':
      return {
        situacao: 'calculada',
        carga: paraUaPorHectare(lotacao.carga.kgPvPorHa),
        suporte: paraUaPorHectare(lotacao.suporte),
      };
  }
}

function lotacaoDoConjunto(
  pastos: ReadonlyArray<PastoNaLotacao>,
  referencia: ReferenciaDaLotacao,
): Resultado<LotacaoDoConjunto, ErroDaLotacaoDaFazenda> {
  const lotacao = cargaSuporteDaFazenda(pastos, referencia);
  const suporteNasEpocas = capacidadeDeSuporteDaFazenda(
    pastos.filter((pasto) => !estaVedadoNoDia(pasto.vedacoes, referencia.dia)),
  );
  if (!lotacao.ok || !suporteNasEpocas.ok) {
    return falha({ codigo: 'fazenda_sem_pasto_em_uso' });
  }
  return sucesso({
    ...lotacao.valor,
    suporteNasEpocas: suporteNasEpocas.valor,
    emUaPorHectare: {
      carga: paraUaPorHectare(lotacao.valor.carga.kgPvPorHa),
      suporte: paraUaPorHectare(lotacao.valor.suporte),
    },
    saldoEmCabecas: saldoDoConjunto(pastos, lotacao.valor),
  });
}

function saldoDoConjunto(pastos: ReadonlyArray<PastoNaLotacao>, lotacao: LotacaoDaFazenda): SaldoDoConjunto {
  const ponderado = pesoMedioPonderado(pastos.flatMap((pasto) => pasto.gado));
  if (!ponderado.ok) {
    return { situacao: 'sem_gado' };
  }
  const saldo = saldoEmCabecas({
    suporte: lotacao.suporte,
    carga: lotacao.carga,
    areaEfetiva: lotacao.areaEfetivaEmUso,
    pesoMedio: ponderado.valor.pesoMedio,
  });
  return { situacao: 'calculado', ...saldo };
}

function indicadoresDaLotacao(
  lotacoes: ReadonlyArray<LotacaoDoPasto>,
  gadoDosLotes: ReadonlyArray<GadoDoLoteAtivo>,
  padrao: {
    readonly tamanhoMaximoDeLote: PadroesVigentes['parametrosDeManejo']['tamanhoMaximoDeLote'];
    readonly metas: MetasDaLotacao;
  },
): IndicadoresDaLotacao {
  return {
    pastosDentroDoSuporte: percentualDePastosDentroDoSuporte(lotacoes, padrao.metas.pastosDentroDoSuporte),
    lotesAdequados: percentualDeLotesAdequados(
      gadoDosLotes.map(({ lote }) => avaliarTamanhoDoLote(lote.composicao, padrao.tamanhoMaximoDeLote)),
      padrao.metas.lotesAdequados,
    ),
  };
}

function versoesUsadas(padroes: PadroesVigentes): VersoesUsadas {
  return {
    padroes: [
      { tipo: 'forrageiras', numero: padroes.forrageiras.versao },
      { tipo: 'parametros_manejo', numero: padroes.parametrosDeManejo.versao },
      { tipo: 'categorias', numero: padroes.categorias.versao },
    ],
    regra: VERSAO_REGRA_DA_LOTACAO,
  };
}
