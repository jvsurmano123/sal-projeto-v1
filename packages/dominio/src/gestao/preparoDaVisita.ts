import type { FatoDoCampo } from '../campo/lancamento.ts';
import type { AlertaDaFazenda } from './alerta.ts';
import type { AcaoDoPlano } from './acao.ts';
import {
  contaDesdeAUltima,
  estadoDaAcaoNoRelatorio,
  temVisitaAnterior,
  type EstadoDaAcaoNoRelatorio,
  type VisitaAnterior,
  type VisitaEntregue,
} from './acoesDoRelatorio.ts';
import { itensDoRelatorio, type ItemNoRelatorio, type PastoDaVisita } from './itensDoRelatorio.ts';
import type { ItemDoRoteiro } from './roteiroDaVisita.ts';
import { roteiroDaVisita, type RoteiroPublicado } from './roteiroPublicado.ts';

export type UltimaVisita = VisitaEntregue & {
  readonly resumo: string;
  readonly itens: ReadonlyArray<ItemNoRelatorio> | null;
};

export type AcaoNoPreparo = Pick<
  AcaoDoPlano,
  'id' | 'titulo' | 'detalhe' | 'prazo' | 'responsavelId' | 'situacao' | 'motivo' | 'feitaEm' | 'validadaEm'
> & { readonly responsavel: string };

export type AlertaNoPreparo = Pick<AlertaDaFazenda, 'id' | 'titulo' | 'detalhe' | 'gravidade' | 'abertoEm'>;

export type PreparoDaVisita = {
  readonly fazendaId: string;
  readonly geradoEm: string;
  readonly ultima: UltimaVisita | null;
  readonly temVisitaAnterior: boolean;
  readonly acoes: ReadonlyArray<AcaoNoPreparo>;
  readonly alertas: ReadonlyArray<AlertaNoPreparo>;
  readonly roteiros: ReadonlyArray<RoteiroPublicado>;
};

export type UltimaVisitaLida = VisitaEntregue & {
  readonly resumo: string;
  readonly checkinEm: string | null;
  readonly roteiroVersaoId: string | null;
  readonly roteiro: ReadonlyArray<ItemDoRoteiro> | null;
};

export type PreparoLido = Omit<PreparoDaVisita, 'ultima' | 'temVisitaAnterior'> & {
  readonly ultima: UltimaVisitaLida | null;
  readonly anterior: VisitaAnterior | null;
  readonly pastos: ReadonlyArray<PastoDaVisita>;
};

export type AcaoNoPreparoComEstado = AcaoNoPreparo & { readonly estado: EstadoDaAcaoNoRelatorio };

const ORDEM_NO_PREPARO: ReadonlyArray<EstadoDaAcaoNoRelatorio> = ['vencida', 'feita_a_conferir', 'aberta', 'cumprida'];

function itensPendentes(ultima: UltimaVisitaLida, lido: PreparoLido): UltimaVisita['itens'] {
  if (ultima.roteiro === null) return null;
  const visita = { roteiro: ultima.roteiro, checkinEm: ultima.checkinEm, roteiroVersaoId: ultima.roteiroVersaoId };
  const roteiro = roteiroDaVisita(visita, lido.roteiros, Date.parse(ultima.encerradaEm));
  return itensDoRelatorio({ visita, roteiro, fotos: [], pastos: lido.pastos, guardado: null }).filter(
    ({ situacao }) => situacao === 'problema' || situacao === 'atencao',
  );
}

function ultimaVisita(lido: PreparoLido): UltimaVisita | null {
  const { ultima } = lido;
  if (ultima === null) return null;
  const { visitaId, dia, encerradaEm, entregueEm, versao, resumo } = ultima;
  return { visitaId, dia, encerradaEm, entregueEm, versao, resumo, itens: itensPendentes(ultima, lido) };
}

export function montarPreparo(lido: PreparoLido): PreparoDaVisita {
  const anteriores = { ultimaEntregue: lido.ultima, anterior: lido.anterior };
  return {
    fazendaId: lido.fazendaId,
    geradoEm: lido.geradoEm,
    ultima: ultimaVisita(lido),
    temVisitaAnterior: temVisitaAnterior(anteriores),
    acoes: lido.acoes.filter((acao) => contaDesdeAUltima(acao, anteriores)),
    alertas: lido.alertas,
    roteiros: lido.roteiros,
  };
}

export function acoesDoPreparo(
  preparo: Pick<PreparoDaVisita, 'acoes'>,
  hoje: string,
): ReadonlyArray<AcaoNoPreparoComEstado> {
  const ordem = (estado: EstadoDaAcaoNoRelatorio) => ORDEM_NO_PREPARO.indexOf(estado);
  return preparo.acoes
    .map((acao) => ({ ...acao, estado: estadoDaAcaoNoRelatorio(acao, hoje) }))
    .toSorted((uma, outra) => ordem(uma.estado) - ordem(outra.estado) || uma.prazo.localeCompare(outra.prazo));
}

function acaoDepoisDoFato(acao: AcaoNoPreparo, fato: FatoDoCampo): AcaoNoPreparo {
  if (fato.tipo === 'acao_feita' && acao.situacao === 'aberta') return { ...acao, situacao: 'feita' };
  if (fato.tipo === 'acao_validada' && acao.situacao === 'feita') {
    return { ...acao, situacao: 'validada', validadaEm: fato.payload.em };
  }
  if (fato.tipo === 'acao_reaberta' && acao.situacao === 'feita') {
    return { ...acao, situacao: 'aberta', feitaEm: null, motivo: fato.payload.motivo.trim() };
  }
  return acao;
}

export function preparoDepoisDosFatos(preparo: PreparoDaVisita, fatos: ReadonlyArray<FatoDoCampo>): PreparoDaVisita {
  const depois = (inicial: AcaoNoPreparo) =>
    fatos.reduce(
      (acao, fato) =>
        'acaoId' in fato.payload && fato.payload.acaoId === acao.id ? acaoDepoisDoFato(acao, fato) : acao,
      inicial,
    );
  return { ...preparo, acoes: preparo.acoes.map(depois) };
}
