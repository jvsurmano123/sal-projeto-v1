import type { Cabecas } from '../compartilhado/cabecas.ts';
import type { DiaDaFazenda } from '../compartilhado/datas.ts';
import type { Fracao } from '../compartilhado/fracao.ts';
import type { Hectares } from '../compartilhado/hectares.ts';
import { marcar } from '../compartilhado/marca.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { somarCabecas } from '../rebanho/composicaoDoLote.ts';
import type { PesoMedio } from '../rebanho/pesoMedio.ts';
import { pesoMedioPonderado, type ParcelaDoPesoMedio } from '../rebanho/pesoMedioPonderado.ts';
import { emKgPvPorHa, suporteNaEpoca, type SuporteNasEpocas } from './capacidadeDeSuporte.ts';
import { cargaDoPasto, saldoEmCabecas, suporteEmCabecas, type CabecasCalculadas, type Carga } from './cargaDoPasto.ts';
import {
  classificarLotacao,
  relacaoCargaSuporte,
  type ClassificacaoDeLotacao,
  type RelacaoCargaSuporte,
} from './classificacaoDeLotacao.ts';
import type { Epoca } from './epoca.ts';
import type { FaixasDeLotacao } from './faixasDeLotacao.ts';
import type { KgPvPorHa } from './kgPvPorHa.ts';
import { capacidadeDeSuporteDaFazenda } from './suporteDaFazenda.ts';
import { estaVedadoNoDia, type Vedacao } from './vedacao.ts';

export const VERSAO_REGRA_DA_LOTACAO = 1;

export type PastoNaLotacao = {
  readonly areaEfetiva: Hectares;
  readonly suporte: SuporteNasEpocas;
  readonly gado: ReadonlyArray<ParcelaDoPesoMedio>;
  readonly vedacoes: ReadonlyArray<Vedacao>;
};

export type ReferenciaDaLotacao = {
  readonly epoca: Epoca;
  readonly dia: DiaDaFazenda;
  readonly faixas: FaixasDeLotacao;
};

export type AvisoDaLotacao = { readonly codigo: 'gado_em_pasto_vedado'; readonly cabecas: Cabecas };

export type LotacaoDoPasto =
  | { readonly situacao: 'vazio'; readonly areaEfetiva: Hectares; readonly suporte: KgPvPorHa }
  | {
      readonly situacao: 'ocupado';
      readonly areaEfetiva: Hectares;
      readonly suporte: KgPvPorHa;
      readonly cabecas: Cabecas;
      readonly pesoMedio: PesoMedio;
      readonly carga: Carga;
      readonly suporteEmCabecas: CabecasCalculadas;
      readonly saldoEmCabecas: CabecasCalculadas;
      readonly relacao: RelacaoCargaSuporte;
      readonly classificacao: ClassificacaoDeLotacao;
    }
  | {
      readonly situacao: 'vedado';
      readonly areaEfetiva: Hectares;
      readonly cabecas: Cabecas;
      readonly avisos: ReadonlyArray<AvisoDaLotacao>;
    };

export type LotacaoDaFazenda = {
  readonly areaEfetivaEmUso: Hectares;
  readonly cabecas: Cabecas;
  readonly carga: Carga;
  readonly suporte: KgPvPorHa;
  readonly relacao: RelacaoCargaSuporte;
  readonly classificacao: ClassificacaoDeLotacao;
  readonly avisos: ReadonlyArray<AvisoDaLotacao>;
};

export type ErroDaLotacaoDaFazenda = { readonly codigo: 'fazenda_sem_pasto_em_uso' };

export type PastosDentroDoSuporte = {
  readonly percentual: Fracao;
  readonly abaixoDaMeta: boolean;
  readonly pastosOcupados: number;
  readonly pastosAcimaDoSuporte: number;
};

export type ErroDePastosDentroDoSuporte = { readonly codigo: 'sem_pastos_ocupados' };

export function lotacaoDoPasto(pasto: PastoNaLotacao, referencia: ReferenciaDaLotacao): LotacaoDoPasto {
  const { areaEfetiva } = pasto;
  if (estaVedadoNoDia(pasto.vedacoes, referencia.dia)) {
    const cabecas = somarCabecas(pasto.gado);
    return { situacao: 'vedado', areaEfetiva, cabecas, avisos: avisosDoGadoVedado(cabecas) };
  }
  const suporte = suporteNaEpoca(pasto.suporte, referencia.epoca);
  const ponderado = pesoMedioPonderado(pasto.gado);
  if (!ponderado.ok) {
    return { situacao: 'vazio', areaEfetiva, suporte };
  }
  const { cabecas, pesoMedio } = ponderado.valor;
  const carga = cargaDoPasto({ cabecas, pesoMedio, areaEfetiva });
  const relacao = relacaoCargaSuporte(carga.kgPvPorHa, suporte);
  return {
    situacao: 'ocupado',
    areaEfetiva,
    suporte,
    cabecas,
    pesoMedio,
    carga,
    suporteEmCabecas: suporteEmCabecas({ suporte, areaEfetiva, pesoMedio }),
    saldoEmCabecas: saldoEmCabecas({ suporte, carga, areaEfetiva, pesoMedio }),
    relacao,
    classificacao: classificarLotacao(relacao, referencia.faixas),
  };
}

export function cargaSuporteDaFazenda(
  pastos: ReadonlyArray<PastoNaLotacao>,
  referencia: ReferenciaDaLotacao,
): Resultado<LotacaoDaFazenda, ErroDaLotacaoDaFazenda> {
  const emUso = pastos.filter((pasto) => !estaVedadoNoDia(pasto.vedacoes, referencia.dia));
  const suporteDosPastos = capacidadeDeSuporteDaFazenda(emUso);
  if (!suporteDosPastos.ok) {
    return falha({ codigo: 'fazenda_sem_pasto_em_uso' });
  }
  const areaEfetivaEmUso = marcar<number, 'Hectares'>(emUso.reduce((soma, pasto) => soma + pasto.areaEfetiva, 0));
  const suporte = suporteNaEpoca(suporteDosPastos.valor, referencia.epoca);
  const carga = cargaDaFazenda(pastos, areaEfetivaEmUso);
  const relacao = relacaoCargaSuporte(carga.kgPvPorHa, suporte);
  const vedados = pastos.filter((pasto) => estaVedadoNoDia(pasto.vedacoes, referencia.dia));
  return sucesso({
    areaEfetivaEmUso,
    cabecas: somarCabecas(pastos.flatMap((pasto) => pasto.gado)),
    carga,
    suporte,
    relacao,
    classificacao: classificarLotacao(relacao, referencia.faixas),
    avisos: vedados.flatMap((pasto) => avisosDoGadoVedado(somarCabecas(pasto.gado))),
  });
}

export function percentualDePastosDentroDoSuporte(
  lotacoes: ReadonlyArray<LotacaoDoPasto>,
  meta: Fracao,
): Resultado<PastosDentroDoSuporte, ErroDePastosDentroDoSuporte> {
  const ocupados = lotacoes.filter((lotacao) => lotacao.situacao === 'ocupado');
  if (ocupados.length === 0) {
    return falha({ codigo: 'sem_pastos_ocupados' });
  }
  const pastosAcimaDoSuporte = ocupados.filter(
    (lotacao) => lotacao.classificacao.situacao === 'acima_do_suporte',
  ).length;
  const percentual = (ocupados.length - pastosAcimaDoSuporte) / ocupados.length;
  return sucesso({
    percentual: marcar<number, 'Fracao'>(percentual),
    abaixoDaMeta: percentual < meta,
    pastosOcupados: ocupados.length,
    pastosAcimaDoSuporte,
  });
}

function cargaDaFazenda(pastos: ReadonlyArray<PastoNaLotacao>, areaEfetivaEmUso: Hectares): Carga {
  const ponderado = pesoMedioPonderado(pastos.flatMap((pasto) => pasto.gado));
  if (!ponderado.ok) {
    return { kgPvPorHa: emKgPvPorHa(0), origem: 'pesagem' };
  }
  const { cabecas, pesoMedio } = ponderado.valor;
  return cargaDoPasto({ cabecas, pesoMedio, areaEfetiva: areaEfetivaEmUso });
}

function avisosDoGadoVedado(cabecas: Cabecas): ReadonlyArray<AvisoDaLotacao> {
  return cabecas > 0 ? [{ codigo: 'gado_em_pasto_vedado', cabecas }] : [];
}
