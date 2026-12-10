import {
  curvaDaPremissa,
  lotesNoBalancoDoAno,
  parametrosDeManejoDaFazenda,
  sucesso,
  sugerirPremissaDoLote,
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
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import { avisosDaConsulta } from '../pastagem/avisosDaLotacao.ts';
import {
  gadoDosLotesAtivos,
  lerDadosDaLotacao,
  type DadosDaLotacao,
  type DependenciasDaLotacao,
} from '../pastagem/lerLotacao.ts';
import type { FazendaDaLotacao } from '../pastagem/lotacaoConsultada.ts';
import {
  calcularPastos,
  type ErroDoPastoNaLotacao,
  type GadoDoLoteAtivo,
  type PastoCalculado,
  type PastoDaConsulta,
} from '../pastagem/pastosDaLotacao.ts';
import type { PadroesVigentes } from '../pastagem/portas.ts';
import { premissasDaFazenda } from './premissasDaFazenda.ts';
import { calendarioDoPlanejamento } from './calendarioDoPlanejamento.ts';
import {
  balancosDoPlanejamento,
  lerExtrasDoPlanejamento,
  type ExtrasDoPlanejamento,
  type LeitoresDosExtrasDoPlanejamento,
} from './balancoMensalDoPlanejamento.ts';
import type { LoteAtivo } from '../rebanho/portas.ts';
import { curvasDisponiveis, lotesDoPlanejamento } from './lotesDoPlanejamento.ts';
import {
  montarPlanejamentoForrageiro,
  type AvisoDoPlanejamentoForrageiro,
  type PartesDoPlanejamento,
  type PlanejamentoForrageiroConsultado,
} from './planejamentoForrageiroConsultado.ts';

export type DependenciasDoCalculoDoPlanejamento = Pick<DependenciasDaLotacao, 'pastagem' | 'padroes' | 'rebanho'> &
  LeitoresDosExtrasDoPlanejamento;

export type PedidoDePlanejamentoForrageiro = {
  readonly fazenda: FazendaDaLotacao;
  readonly ano: number;
};

export type ErroDaConsultaDoPlanejamentoForrageiro =
  | FalhaDeConexao
  | ErroDoManejoDaFazenda
  | ErroDoPastoNaLotacao
  | ErroDoCalendarioDasEpocas
  | ErroDaPremissaDoLote
  | { readonly codigo: 'fazenda_sem_pasto_com_parametros' };

type LotesDoBalanco = {
  readonly lotes: ReadonlyArray<LoteNoBalanco>;
  readonly avisos: ReadonlyArray<AvisoDoPlanejamentoForrageiro>;
};

type LidoDaFazenda = DadosDaLotacao & { readonly extras: ExtrasDoPlanejamento };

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
  const [leitura, extras] = await Promise.all([
    lerDadosDaLotacao(dependencias, pedido.fazenda.id),
    lerExtrasDoPlanejamento(dependencias, pedido.fazenda.id, pedido.ano),
  ]);
  if (!leitura.ok) return leitura;
  if (!extras.ok) return extras;
  return calcularPlanejamento({ ...leitura.valor, extras: extras.valor }, pedido);
}

function calcularPlanejamento(
  lido: LidoDaFazenda,
  pedido: PedidoDePlanejamentoForrageiro & { readonly premissasInformadas: ReadonlyArray<PremissaDoLote> },
): Resultado<PlanejamentoForrageiroConsultado, ErroDaConsultaDoPlanejamentoForrageiro> {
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
  return sucesso(
    montarPlanejamentoForrageiro(
      partesDoPlanejamento({
        base: base.valor,
        lido,
        ano: pedido.ano,
        premissas: comPremissa.map(({ premissa }) => premissa),
        doBalanco: doBalanco.valor,
      }),
    ),
  );
}

type EntradaDasPartes = {
  readonly base: BaseDoPlanejamento;
  readonly lido: LidoDaFazenda;
  readonly ano: number;
  readonly premissas: ReadonlyArray<PremissaDoLote>;
  readonly doBalanco: LotesDoBalanco;
};

function partesDoPlanejamento({ base, lido, ano, premissas, doBalanco }: EntradaDasPartes): PartesDoPlanejamento {
  const { pastos, calculados, calendario, gadoDosLotes, manejo } = base;
  const { padroes } = lido;
  const { curvasDeGanho } = padroes.parametrosDeManejo;
  return {
    calendario,
    padroes,
    ...balancosDoPlanejamento({
      ...base,
      lotes: doBalanco.lotes,
      tabelaDeUa: padroes.categorias.uaDeReferencia,
      extras: lido.extras,
    }),
    premissas,
    pastosSemParametros: pastos.length - calculados.length,
    pastos: pastosNaConta(pastos, calculados),
    premissasDaFazenda: premissasDaFazenda(manejo, lido.ajusteDaFazenda),
    lotes: lotesDoPlanejamento({
      gadoDosLotes,
      premissas,
      curvas: curvasDeGanho,
      inicio: { ano, primeiroMes: calendario.epocas.aguas.meses[0] ?? manejo.mesDeInicioDasAguas },
    }),
    curvasDeGanho: curvasDisponiveis(curvasDeGanho),
    avisos: [...avisosDaConsulta(pastos, gadoDosLotes), ...doBalanco.avisos],
  };
}

function pastosNaConta(
  pastos: ReadonlyArray<PastoDaConsulta>,
  calculados: ReadonlyArray<PastoCalculado>,
): PartesDoPlanejamento['pastos'] {
  return {
    naConta: calculados.length,
    total: pastos.length,
    comVedacao: calculados.filter(({ naLotacao }) => naLotacao.vedacoes.length > 0).length,
  };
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
  const calendario = calendarioDoPlanejamento({ ano, manejo: manejo.valor, calculados, pastagem, padroes });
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
