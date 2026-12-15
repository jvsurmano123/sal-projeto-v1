import type {
  DadosDosLotesDaTelaDeRebanho,
  LoteDaTelaDeRebanho,
  SituacaoDoLoteDaTelaDeRebanho,
} from '@central/aplicacao';
import type {
  LinhaDaCategoriaAnimal,
  LinhaDoEventoDaPagina,
  LinhaDoLoteDaPagina,
  LinhaDoPastoDaPagina,
  LinhaDoSuplementoDoRebanho,
} from './linhas.ts';
import { formatarDia, linhasDoLote } from './linhas.ts';
import {
  categoriaDominante,
  metaDoLote,
  montarTabelaDeUa,
  pesoDasLinhas,
  resumoDaComposicao,
  totalDeCabecas,
  uaDasLinhas,
} from './composicao.ts';

export type SituacaoPorLote = ReadonlyMap<string, SituacaoDoLoteDaTelaDeRebanho>;

function temProblema(evento: LinhaDoEventoDaPagina, reenviados: ReadonlySet<string>): boolean {
  if (evento.situacao === 'em_revisao') return true;
  if (evento.situacao === 'rejeitado') return !reenviados.has(evento.id);
  return evento.tipo === 'correcao' && evento.corrige_evento_id !== null;
}

export function situacoesDosLotes(
  lotes: ReadonlyArray<LinhaDoLoteDaPagina>,
  eventos: ReadonlyArray<LinhaDoEventoDaPagina>,
): SituacaoPorLote {
  const situacoes = new Map<string, SituacaoDoLoteDaTelaDeRebanho>();
  const reenviados = new Set(
    eventos.flatMap(({ tipo, corrige_evento_id }) =>
      tipo !== 'correcao' && corrige_evento_id !== null ? [corrige_evento_id] : [],
    ),
  );
  for (const lote of lotes) {
    const doLote = linhasDoLote(eventos, lote.id, 'loteId');
    const comProblema = doLote.some((evento) => temProblema(evento, reenviados));
    const aguardando = doLote.some((evento) => evento.situacao === 'aguardando_aprovacao');
    situacoes.set(lote.id, comProblema ? 'com-problema' : aguardando ? 'reversao-pendente' : 'enviado');
  }
  return situacoes;
}

function localDoLote(lote: LinhaDoLoteDaPagina, pastos: ReadonlyMap<string, LinhaDoPastoDaPagina>) {
  if (lote.local_tipo === 'curral') return { pasto: 'Curral', retiro: 'Confinamento' };
  const pasto = pastos.get(lote.local_id);
  return { pasto: pasto?.nome ?? 'Pasto removido', retiro: pasto?.retiro?.nome ?? '—' };
}

type ContextoDosLotes = {
  readonly lotes: ReadonlyArray<LinhaDoLoteDaPagina>;
  readonly pastos: ReadonlyArray<LinhaDoPastoDaPagina>;
  readonly categorias: ReadonlyArray<LinhaDaCategoriaAnimal>;
  readonly suplementos: ReadonlyArray<LinhaDoSuplementoDoRebanho>;
  readonly eventos: ReadonlyArray<LinhaDoEventoDaPagina>;
  readonly encerrados: number;
};

function mapearLote(
  lote: LinhaDoLoteDaPagina,
  {
    pastos,
    situacoes,
    tabelaDeUa,
    suplementos,
  }: {
    readonly pastos: ReadonlyMap<string, LinhaDoPastoDaPagina>;
    readonly situacoes: SituacaoPorLote;
    readonly tabelaDeUa: ReturnType<typeof montarTabelaDeUa>;
    readonly suplementos: ReadonlyMap<string, LinhaDoSuplementoDoRebanho>;
  },
): LoteDaTelaDeRebanho {
  const local = localDoLote(lote, pastos);
  const ua = uaDasLinhas(lote.lote_composicao, tabelaDeUa);
  const peso = pesoDasLinhas(lote.lote_composicao);
  const meta = metaDoLote(lote, suplementos);
  return {
    id: lote.codigo,
    nome: lote.nome,
    retiro: local.retiro,
    pasto: local.pasto,
    composicao: resumoDaComposicao(lote.lote_composicao),
    categoria: categoriaDominante(lote.lote_composicao),
    criadoEm: lote.criado_em.slice(0, 10),
    cabecas: totalDeCabecas(lote.lote_composicao),
    ua: ua.ua,
    uaEstimada: peso === undefined || ua.estimada === 'sim' ? 'sim' : 'nao',
    pesoKg: peso === undefined ? null : Math.round(peso.quilos),
    pesagemEm: peso === undefined ? null : formatarDia(peso.dia),
    suplemento: meta.suplemento,
    metaGramas: meta.gramas,
    situacao: situacoes.get(lote.id) ?? 'enviado',
  };
}

export function mapearDadosDosLotes({
  lotes,
  pastos,
  categorias,
  suplementos,
  eventos,
  encerrados,
}: ContextoDosLotes): DadosDosLotesDaTelaDeRebanho {
  const mapaDePastos = new Map(pastos.map((pasto) => [pasto.id, pasto]));
  const mapaDeSuplementos = new Map(suplementos.map((suplemento) => [suplemento.id, suplemento]));
  const tabelaDeUa = montarTabelaDeUa(categorias);
  const situacoes = situacoesDosLotes(lotes, eventos);
  const ativos = lotes.filter((lote) => lote.situacao === 'ativo');
  const mapeados = ativos.map((lote) =>
    mapearLote(lote, { pastos: mapaDePastos, situacoes, tabelaDeUa, suplementos: mapaDeSuplementos }),
  );
  return {
    retiros: [...new Set(mapeados.map((lote) => lote.retiro))].sort(),
    categorias: [...new Set(mapeados.map((lote) => lote.categoria))].sort(),
    encerrados,
    consumoTotalKgDia: mapeados.reduce(
      (total, lote) => total + (lote.metaGramas === null ? 0 : (lote.cabecas * lote.metaGramas) / 1000),
      0,
    ),
    lotes: mapeados,
  };
}
