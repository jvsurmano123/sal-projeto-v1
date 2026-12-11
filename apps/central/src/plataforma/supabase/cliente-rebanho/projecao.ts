import type { DadosDaProjecaoDaTelaDeRebanho, FalhaDeConexao, Relogio } from '@central/aplicacao';
import { sucesso, type EventoDoHistoricoDaProjecao, type Resultado, type RebanhoPorCategoria } from '@central/dominio';
import { diaDeHoje } from '../leitorDaRegiaoSupabase.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import {
  categoriasDaProjecao,
  indicesDaProjecao,
  indicesSugeridos,
  lerEventosDoHistorico,
  lerRebanhoAtual,
  movimentosDaProjecao,
  originaisDosMeses,
  projetar,
  serieDaProjecao,
  somaDoConteudo,
  temRebanho,
  totaisDosMeses,
  type RebanhoAtual,
} from './projecaoDoRebanho.ts';
import { lerRebanhoRealDosMeses, reaisDosMeses, type RebanhoRealDosMeses } from './rebanhoRealDosMeses.ts';
import { EPOCAS, MESES, conteudoDoJson, conteudoPadrao, type ConteudoDaProjecao } from './projecaoDoDocumento.ts';

type DocumentoLido = Awaited<ReturnType<typeof versaoDoDocumento>>;

async function versaoDoDocumento(cliente: ClienteSupabase, fazendaId: string) {
  const documento = await cliente
    .from('documento')
    .select('id, ano, revisao, versao_publicada_id')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'projecao_rebanho')
    .maybeSingle();
  if (documento.error !== null) return { falha: falhaDaConsulta(documento.status) } as const;
  if (documento.data === null) return { documento: undefined } as const;
  const versoes = await cliente
    .from('documento_versao')
    .select('numero, estado, vigente_desde, entrada')
    .eq('documento_id', documento.data.id)
    .order('numero', { ascending: false });
  if (versoes.error !== null) return { falha: falhaDaConsulta(versoes.status) } as const;
  const rascunho = versoes.data.find((versao) => versao.estado !== 'publicada');
  const publicada = versoes.data.find((versao) => versao.estado === 'publicada');
  return { documento: documento.data, rascunho, publicada } as const;
}

function detalheDaBase(vigenteDesde: string | null | undefined): string {
  if (vigenteDesde === null || vigenteDesde === undefined) return 'sem versão publicada';
  return `publicada em ${vigenteDesde.slice(8, 10)}/${vigenteDesde.slice(5, 7)}`;
}

type Conteudos = {
  readonly atual: ConteudoDaProjecao;
  readonly original: ConteudoDaProjecao;
  readonly base: 'rascunho' | 'publicada' | 'pan';
};

async function conteudoDoDocumento(
  cliente: ClienteSupabase,
  fazendaId: string,
  lida: Exclude<DocumentoLido, { readonly falha: unknown }>,
): Promise<Conteudos> {
  const doRascunho = conteudoDoJson(lida.rascunho?.entrada);
  const daPublicada = conteudoDoJson(lida.publicada?.entrada);
  if (doRascunho !== undefined) {
    return {
      atual: doRascunho,
      original: daPublicada ?? (await conteudoPadrao(cliente, fazendaId)),
      base: 'rascunho',
    };
  }
  if (daPublicada !== undefined) return { atual: daPublicada, original: daPublicada, base: 'publicada' };
  const pan = await conteudoPadrao(cliente, fazendaId);
  return { atual: pan, original: pan, base: 'pan' };
}

function atuaisDoConteudo(
  base: Conteudos['base'],
  conteudo: ConteudoDaProjecao,
  projetados: ReadonlyArray<number>,
): ReadonlyArray<number> {
  return base === 'rascunho' ? MESES.map((_mes, indice) => somaDoConteudo(conteudo.categorias, indice)) : projetados;
}

function categoriasDaTela(entrada: {
  readonly conteudo: ConteudoDaProjecao;
  readonly projetados: ReadonlyArray<RebanhoPorCategoria>;
  readonly nomes: ReadonlyMap<string, string>;
}): DadosDaProjecaoDaTelaDeRebanho['categorias'] {
  return entrada.conteudo.categorias.length > 0
    ? entrada.conteudo.categorias
    : categoriasDaProjecao(entrada.projetados, entrada.nomes);
}

type EntradaDaMontagem = {
  readonly lida: Exclude<DocumentoLido, { readonly falha: unknown }>;
  readonly conteudos: Conteudos;
  readonly rebanho: RebanhoAtual;
  readonly eventos: ReadonlyArray<EventoDoHistoricoDaProjecao>;
  readonly real: RebanhoRealDosMeses;
  readonly hoje: string;
};

function montarDados(entrada: EntradaDaMontagem): DadosDaProjecaoDaTelaDeRebanho {
  const ano = Number(entrada.hoje.slice(0, 4));
  const mesAtual = Number(entrada.hoje.slice(5, 7)) - 1;
  const sugeridos = indicesSugeridos(entrada.eventos, entrada.rebanho.porCodigo);
  const indices = indicesDaProjecao(sugeridos, entrada.conteudos.atual);
  const movimentos = movimentosDaProjecao(entrada.conteudos.atual.movimentos, entrada.rebanho.nomes);
  const projetados = projetar({
    rebanho: entrada.rebanho.porCodigo,
    indices: indices.valores,
    movimentos,
    mesAtual,
  });
  const atuais = atuaisDoConteudo(entrada.conteudos.base, entrada.conteudos.atual, totaisDosMeses(projetados));
  const serie = serieDaProjecao({
    atuais,
    originais: originaisDosMeses(entrada.conteudos.original.categorias),
    reais: reaisDosMeses({
      ...entrada.real,
      ano,
      mesAtual,
      cabecasAtuais: Object.values(entrada.rebanho.porCodigo).reduce((total, cabecas) => total + cabecas, 0),
    }),
    mesAtual,
    temRebanho: temRebanho(entrada.rebanho.porCodigo) ? 'sim' : 'nao',
  });
  return {
    ...entrada.conteudos.atual,
    documento: `Projeção de rebanho ${String(ano)}`,
    versaoBase: entrada.lida.publicada?.numero ?? 0,
    ano,
    revisao: entrada.lida.documento?.revisao ?? 0,
    detalheDaBase: detalheDaBase(entrada.lida.publicada?.vigente_desde),
    editando: 'você (trava até publicar)',
    meses: [...MESES],
    epocas: [...EPOCAS],
    indices: [...indices.tela],
    categorias: categoriasDaTela({
      conteudo: entrada.conteudos.atual,
      projetados,
      nomes: entrada.rebanho.nomes,
    }),
    serie,
    mesAtual,
    anoOriginal: entrada.conteudos.original.anoOriginal,
  };
}

export async function lerProjecaoDaPagina(
  cliente: ClienteSupabase,
  fazendaId: string,
  relogio: Relogio,
): Promise<Resultado<DadosDaProjecaoDaTelaDeRebanho, FalhaDeConexao>> {
  const lida = await versaoDoDocumento(cliente, fazendaId);
  if ('falha' in lida) return { ok: false, erro: lida.falha };
  const hoje = diaDeHoje(relogio);
  const conteudos = await conteudoDoDocumento(cliente, fazendaId, lida);
  const [rebanho, eventos, real] = await Promise.all([
    lerRebanhoAtual(cliente, fazendaId),
    lerEventosDoHistorico(cliente, fazendaId, hoje),
    lerRebanhoRealDosMeses(cliente, fazendaId, hoje),
  ]);
  if (!rebanho.ok) return rebanho;
  if (!eventos.ok) return eventos;
  if (!real.ok) return real;
  return sucesso(
    montarDados({ lida, conteudos, rebanho: rebanho.valor, eventos: eventos.valor, real: real.valor, hoje }),
  );
}

export function conteudoParaSalvar(projecao: DadosDaProjecaoDaTelaDeRebanho): ConteudoDaProjecao {
  return {
    meses: projecao.meses,
    epocas: projecao.epocas,
    indices: projecao.indices,
    categorias: projecao.categorias,
    alteradas: [],
    movimentos: projecao.movimentos,
    serie: projecao.serie,
    mesAtual: projecao.mesAtual,
    anoOriginal: projecao.anoOriginal,
  };
}

const INICIO_DO_MES_NO_DIA = 5;
const FIM_DO_MES_NO_DIA = 7;
const SEM_CONTEUDO_PUBLICADO = { indices: [], categorias: [], movimentos: [], anoOriginal: '' } as const;

export type RebanhoProjetado = ReadonlyArray<RebanhoPorCategoria> | null;

export async function lerRebanhoProjetado(
  cliente: ClienteSupabase,
  fazendaId: string,
  hoje: string,
): Promise<Resultado<RebanhoProjetado, FalhaDeConexao>> {
  const lida = await versaoDoDocumento(cliente, fazendaId);
  if ('falha' in lida) return { ok: false, erro: lida.falha };
  const [rebanho, eventos] = await Promise.all([
    lerRebanhoAtual(cliente, fazendaId),
    lerEventosDoHistorico(cliente, fazendaId, hoje),
  ]);
  if (!rebanho.ok) return rebanho;
  if (!eventos.ok) return eventos;
  if (!temRebanho(rebanho.valor.porCodigo)) return sucesso(null);
  const publicado = conteudoDoJson(lida.publicada?.entrada) ?? SEM_CONTEUDO_PUBLICADO;
  const sugeridos = indicesSugeridos(eventos.valor, rebanho.valor.porCodigo);
  return sucesso(
    projetar({
      rebanho: rebanho.valor.porCodigo,
      indices: indicesDaProjecao(sugeridos, publicado).valores,
      movimentos: movimentosDaProjecao(publicado.movimentos, rebanho.valor.nomes),
      mesAtual: Number(hoje.slice(INICIO_DO_MES_NO_DIA, FIM_DO_MES_NO_DIA)) - 1,
    }),
  );
}
