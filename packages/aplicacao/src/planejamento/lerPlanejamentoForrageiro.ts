import {
  balancoForrageiroPorEpoca,
  calendarioDasEpocas,
  curvaDaPremissa,
  diasDeSafraDaFazenda,
  falha,
  lotesNoBalancoDoAno,
  parametrosDeManejoDaFazenda,
  sucesso,
  sugerirPremissaDoLote,
  type BalancoForrageiro,
  type CalendarioDasEpocas,
  type ErroDaPremissaDoLote,
  type ErroDoCalendarioDasEpocas,
  type ErroDoManejoDaFazenda,
  type Falha,
  type LoteNoBalanco,
  type ParametrosDeManejo,
  type PremissaDoLote,
  type Resultado,
} from '@central/dominio';
import { avisosDaConsulta } from '../pastagem/avisosDaLotacao.ts';
import { gadoDosLotesAtivos, lerDadosDaLotacao, type DependenciasDaLotacao } from '../pastagem/lerLotacao.ts';
import type { FazendaDaLotacao } from '../pastagem/lotacaoConsultada.ts';
import {
  calcularPastos,
  type ErroDoPastoNaLotacao,
  type GadoDoLoteAtivo,
  type PastagemLida,
  type PastoCalculado,
  type PastoDaConsulta,
} from '../pastagem/pastosDaLotacao.ts';
import type { PadroesVigentes } from '../pastagem/portas.ts';
import type { LoteAtivo } from '../rebanho/portas.ts';
import {
  montarPlanejamentoForrageiro,
  type AvisoDoPlanejamentoForrageiro,
  type PlanejamentoForrageiroConsultado,
} from './planejamentoForrageiroConsultado.ts';

export type DependenciasDoCalculoDoPlanejamento = Pick<DependenciasDaLotacao, 'pastagem' | 'padroes' | 'rebanho'>;

export type PedidoDePlanejamentoForrageiro = {
  readonly fazenda: FazendaDaLotacao;
  readonly ano: number;
};

export type ErroDaConsultaDoPlanejamentoForrageiro =
  | ErroDoManejoDaFazenda
  | ErroDoPastoNaLotacao
  | ErroDoCalendarioDasEpocas
  | ErroDaPremissaDoLote
  | { readonly codigo: 'fazenda_sem_pasto_com_parametros' };

type LotesDoBalanco = {
  readonly lotes: ReadonlyArray<LoteNoBalanco>;
  readonly avisos: ReadonlyArray<AvisoDoPlanejamentoForrageiro>;
};

type LidoDaFazenda = Awaited<ReturnType<typeof lerDadosDaLotacao>>;

type BaseDoPlanejamento = {
  readonly manejo: ParametrosDeManejo;
  readonly pastos: ReadonlyArray<PastoDaConsulta>;
  readonly calculados: ReadonlyArray<PastoCalculado>;
  readonly calendario: CalendarioDasEpocas;
  readonly gadoDosLotes: ReadonlyArray<GadoDoLoteAtivo>;
};

type LoteComPremissa = { readonly lote: LoteAtivo; readonly premissa: PremissaDoLote };

export async function lerPlanejamentoForrageiro(
  dependencias: DependenciasDoCalculoDoPlanejamento,
  pedido: PedidoDePlanejamentoForrageiro & { readonly premissasInformadas: ReadonlyArray<PremissaDoLote> },
): Promise<Resultado<PlanejamentoForrageiroConsultado, ErroDaConsultaDoPlanejamentoForrageiro>> {
  const lido = await lerDadosDaLotacao(dependencias, pedido.fazenda.id);
  const base = baseDoPlanejamento(lido, pedido.ano);
  if (!base.ok) {
    return base;
  }
  const { padroes } = lido;
  const comPremissa = lotesComPremissa(lido.lotes, pedido.premissasInformadas, padroes);
  const doBalanco = lotesDoBalanco(comPremissa, padroes);
  if (!doBalanco.ok) {
    return doBalanco;
  }
  const { pastos, calculados, calendario, gadoDosLotes } = base.valor;
  return sucesso(
    montarPlanejamentoForrageiro({
      calendario,
      padroes,
      balanco: balancoDoAno(base.valor, doBalanco.valor.lotes, padroes),
      premissas: comPremissa.map(({ premissa }) => premissa),
      pastosSemParametros: pastos.length - calculados.length,
      avisos: [...avisosDaConsulta(pastos, gadoDosLotes), ...doBalanco.valor.avisos],
    }),
  );
}

function balancoDoAno(
  { calendario, manejo, calculados }: BaseDoPlanejamento,
  lotes: ReadonlyArray<LoteNoBalanco>,
  padroes: PadroesVigentes,
): BalancoForrageiro {
  return balancoForrageiroPorEpoca({
    calendario,
    manejo,
    pastos: calculados.map(({ naLotacao }) => naLotacao),
    lotes,
    tabelaDeUa: padroes.categorias.uaDeReferencia,
  });
}

function baseDoPlanejamento(
  { pastagem, padroes, ajusteDaFazenda, lotes }: LidoDaFazenda,
  ano: number,
): Resultado<BaseDoPlanejamento, ErroDaConsultaDoPlanejamentoForrageiro> {
  const manejo = parametrosDeManejoDaFazenda(padroes.parametrosDeManejo.manejo, ajusteDaFazenda);
  if (!manejo.ok) {
    return manejo;
  }
  const gadoDosLotes = gadoDosLotesAtivos(lotes, padroes);
  const pastos = calcularPastos({
    pastagem,
    padrao: { forrageiras: padroes.forrageiras.parametros, manejoDaFazenda: manejo.valor },
    gadoDosLotes,
  });
  if (!pastos.ok) {
    return pastos;
  }
  const calculados = pastos.valor.flatMap((pasto) => (pasto.situacao === 'calculado' ? [pasto] : []));
  const calendario = calendarioDoAno({ ano, manejo: manejo.valor, calculados, pastagem, padroes });
  if (!calendario.ok) {
    return calendario;
  }
  return sucesso({
    manejo: manejo.valor,
    pastos: pastos.valor,
    calculados,
    calendario: calendario.valor,
    gadoDosLotes,
  });
}

type PartesDoCalendario = {
  readonly ano: number;
  readonly manejo: ParametrosDeManejo;
  readonly calculados: ReadonlyArray<PastoCalculado>;
  readonly pastagem: PastagemLida;
  readonly padroes: PadroesVigentes;
};

function calendarioDoAno(
  partes: PartesDoCalendario,
): Resultado<CalendarioDasEpocas, ErroDoCalendarioDasEpocas | { readonly codigo: 'fazenda_sem_pasto_com_parametros' }> {
  const diasDeSafra = diasDeSafraDaFazenda(
    partes.calculados.flatMap(({ pastoId, naLotacao }) => {
      const forrageiraId = partes.pastagem.parametros.find((parametro) => parametro.pastoId === pastoId)?.forrageiraId;
      const forrageira = partes.padroes.forrageiras.parametros.get(forrageiraId ?? '');
      return forrageira === undefined
        ? []
        : [{ diasDeSafra: forrageira.diasDeSafra, areaEfetiva: naLotacao.areaEfetiva }];
    }),
  );
  if (diasDeSafra === null) {
    return falha({ codigo: 'fazenda_sem_pasto_com_parametros' });
  }
  return calendarioDasEpocas({ ano: partes.ano, mesDeInicioDasAguas: partes.manejo.mesDeInicioDasAguas, diasDeSafra });
}

function lotesComPremissa(
  lotes: ReadonlyArray<LoteAtivo>,
  informadas: ReadonlyArray<PremissaDoLote>,
  padroes: PadroesVigentes,
): ReadonlyArray<LoteComPremissa> {
  return lotes.map((lote) => ({
    lote,
    premissa:
      informadas.find(({ loteId }) => loteId === lote.loteId) ??
      sugerirPremissaDoLote(lote, padroes.parametrosDeManejo.curvasDeGanho),
  }));
}

function lotesDoBalanco(
  comPremissa: ReadonlyArray<LoteComPremissa>,
  padroes: PadroesVigentes,
): Resultado<LotesDoBalanco, ErroDaPremissaDoLote> {
  const comCurva = comPremissa.map(({ lote, premissa }) => ({
    lote,
    curva: curvaDaPremissa(premissa, padroes.parametrosDeManejo.curvasDeGanho),
  }));
  const recusada = comCurva.map(({ curva }) => curva).find((curva): curva is Falha<ErroDaPremissaDoLote> => !curva.ok);
  if (recusada !== undefined) {
    return recusada;
  }
  const noBalanco = comCurva.flatMap(({ lote, curva }) =>
    curva.ok ? [{ loteId: lote.loteId, doLote: lotesNoBalancoDoAno(lote.composicao, curva.valor) }] : [],
  );
  return sucesso({
    lotes: noBalanco.flatMap(({ doLote }) => doLote.lotes),
    avisos: noBalanco.flatMap(({ loteId, doLote }) =>
      doLote.cabecasARevisar > 0
        ? [{ codigo: 'categoria_a_revisar' as const, loteId, cabecas: doLote.cabecasARevisar }]
        : [],
    ),
  });
}
