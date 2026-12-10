import type {
  AvaliacaoDoPasto,
  EventoDaFichaDoPasto,
  FalhaDeConexao,
  FichaDoPasto,
  LeitorDePastagem,
  TratoExecutadoDoPasto,
  VedacaoRealizadaDoPasto,
} from '@central/aplicacao';
import {
  compararVedacaoPlanejada,
  criarDiaDaFazenda,
  falha,
  sucesso,
  type DiaDaFazenda,
  type Resultado,
} from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase';
import {
  COLUNAS_DA_VEDACAO,
  COLUNAS_DO_PARAMETRO_DO_PASTO,
  COLUNAS_DO_PASTO,
  parametrosDoPastoDaLinha,
  pastosDasLinhas,
  vedacaoDaLinha,
} from './linhasDaPastagem';
import { converterTodas, falhaDaConsulta, lerResposta } from './respostaDaLeitura';

const LIMITE_DA_FICHA = 50;

type LinhaDoEvento = { readonly dia_fato: string; readonly payload: unknown };

type LinhaDaVedacaoPlanejada = { readonly inicio: string; readonly fim: string };

type LinhaDoLoteDoPasto = {
  readonly nome: string;
  readonly lote_composicao: ReadonlyArray<{ readonly cabecas: number }>;
};

type LinhaDaOperacao = { readonly id: string; readonly nome: string };

function campo(payload: unknown, chave: string): unknown {
  if (typeof payload !== 'object' || payload === null || !(chave in payload)) return null;
  return Reflect.get(payload, chave);
}

function texto(payload: unknown, chave: string): string | null {
  const valor = campo(payload, chave);
  return typeof valor === 'string' && valor !== '' ? valor : null;
}

function numero(payload: unknown, chave: string): number | null {
  const valor = campo(payload, chave);
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null;
}

function dia(iso: string): DiaDaFazenda | undefined {
  const criado = criarDiaDaFazenda(iso);
  return criado.ok ? criado.valor : undefined;
}

function avaliacaoDaLinha(linha: LinhaDoEvento): AvaliacaoDoPasto | undefined {
  const convertido = dia(linha.dia_fato);
  if (convertido === undefined) return undefined;
  return {
    dia: convertido,
    condicao: texto(linha.payload, 'condicao'),
    infestacao: numero(linha.payload, 'infestacao'),
    perfilDeInvasoras: texto(linha.payload, 'perfilInvasoras'),
    aguada: texto(linha.payload, 'aguada'),
    cerca: texto(linha.payload, 'cerca'),
  };
}

function tratoDaLinha(linha: LinhaDoEvento, operacoes: ReadonlyMap<string, string>): TratoExecutadoDoPasto | undefined {
  const convertido = dia(linha.dia_fato);
  const operacaoId = texto(linha.payload, 'operacaoId');
  if (convertido === undefined || operacaoId === null) return undefined;
  return {
    dia: convertido,
    operacao: operacoes.get(operacaoId) ?? 'Trato',
    areaFeitaHa: numero(linha.payload, 'areaFeitaHa') ?? 0,
    quantidadeKg: numero(linha.payload, 'quantidadeKg'),
  };
}

function detalheDaAvaliacao(avaliacao: AvaliacaoDoPasto): string {
  const condicao = avaliacao.condicao ?? 'sem base';
  const invasoras = avaliacao.infestacao === null ? 'sem base' : String(avaliacao.infestacao);
  return `Condição ${condicao} · invasoras ${invasoras}`;
}

type PartesDaFicha = {
  readonly avaliacoes: ReadonlyArray<AvaliacaoDoPasto>;
  readonly tratos: ReadonlyArray<TratoExecutadoDoPasto>;
  readonly vedacoes: ReadonlyArray<VedacaoRealizadaDoPasto>;
};

function eventosDaFicha({ avaliacoes, tratos, vedacoes }: PartesDaFicha): ReadonlyArray<EventoDaFichaDoPasto> {
  const daAvaliacao = avaliacoes.map((avaliacao): EventoDaFichaDoPasto => ({
    dia: avaliacao.dia,
    tipo: 'avaliacao',
    titulo: 'Avaliação do pasto',
    detalhe: detalheDaAvaliacao(avaliacao),
  }));
  const doTrato = tratos.map((trato): EventoDaFichaDoPasto => ({
    dia: trato.dia,
    tipo: 'trato',
    titulo: `Trato: ${trato.operacao}`,
    detalhe: `${trato.areaFeitaHa.toLocaleString('pt-BR')} ha${trato.quantidadeKg === null ? '' : ` · ${trato.quantidadeKg.toLocaleString('pt-BR')} kg`}`,
  }));
  const daVedacao = vedacoes.map((vedacao): EventoDaFichaDoPasto => ({
    dia: vedacao.inicio,
    tipo: 'vedacao',
    titulo: vedacao.motivo === 'reforma' ? 'Reforma do pasto' : 'Vedação do pasto',
    detalhe: `${vedacao.inicio} a ${vedacao.fim}`,
  }));
  return [...daAvaliacao, ...doTrato, ...daVedacao].sort((a, b) => b.dia.localeCompare(a.dia));
}

async function nomesDasOperacoes(
  cliente: ClienteSupabase,
  linhas: ReadonlyArray<LinhaDoEvento>,
): Promise<ReadonlyMap<string, string>> {
  const ids = [...new Set(linhas.flatMap((linha) => texto(linha.payload, 'operacaoId') ?? []))];
  if (ids.length === 0) return new Map<string, string>();
  const resposta = await cliente.from('trato_operacao').select('id, nome').in('id', ids);
  if (resposta.error !== null) return new Map<string, string>();
  const operacoes: ReadonlyArray<LinhaDaOperacao> = resposta.data;
  return new Map(operacoes.map((linha) => [linha.id, linha.nome]));
}

function vedacoesRealizadas(linhas: ReadonlyArray<LinhaDaVedacaoRealizada>): ReadonlyArray<VedacaoRealizadaDoPasto> {
  return linhas.flatMap((linha) => {
    const inicio = dia(linha.inicio);
    const fim = dia(linha.fim);
    if (inicio === undefined || fim === undefined) return [];
    return [{ inicio, fim, motivo: linha.motivo === 'reforma' ? 'reforma' : 'vedacao' }];
  });
}

function vedacoesPlanejadas(linhas: ReadonlyArray<LinhaDaVedacaoPlanejada>) {
  return linhas.flatMap((linha) => {
    const inicio = dia(linha.inicio);
    const fim = dia(linha.fim);
    return inicio === undefined || fim === undefined ? [] : [{ inicio, fim }];
  });
}

type LinhaDaVedacaoRealizada = { readonly inicio: string; readonly fim: string; readonly motivo: string };

type LinhasDaFicha = {
  readonly avaliacoes: ReadonlyArray<LinhaDoEvento>;
  readonly tratos: ReadonlyArray<LinhaDoEvento>;
  readonly vedacoes: ReadonlyArray<LinhaDaVedacaoRealizada>;
  readonly planejadas: ReadonlyArray<LinhaDaVedacaoPlanejada>;
  readonly lotes: ReadonlyArray<LinhaDoLoteDoPasto>;
};

async function consultarLinhasDaFicha(
  cliente: ClienteSupabase,
  fazendaId: string,
  pastoId: string,
): Promise<Resultado<LinhasDaFicha, FalhaDeConexao>> {
  const [avaliacoes, tratos, vedacoes, planejadas, lotes] = await Promise.all([
    cliente
      .from('evento')
      .select('dia_fato, payload')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'avaliacao_pasto')
      .in('situacao', ['aceito', 'em_revisao'])
      .eq('payload->>pastoId', pastoId)
      .order('dia_fato', { ascending: false })
      .limit(LIMITE_DA_FICHA),
    cliente
      .from('evento')
      .select('dia_fato, payload')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'trato_executado')
      .in('situacao', ['aceito', 'em_revisao'])
      .eq('payload->>pastoId', pastoId)
      .order('dia_fato', { ascending: false })
      .limit(LIMITE_DA_FICHA),
    cliente
      .from('periodo_vedacao')
      .select('inicio, fim, motivo')
      .eq('fazenda_id', fazendaId)
      .eq('pasto_id', pastoId)
      .eq('ativo', true)
      .order('inicio', { ascending: false }),
    cliente
      .from('vedacao_planejada')
      .select('inicio, fim')
      .eq('fazenda_id', fazendaId)
      .eq('pasto_id', pastoId)
      .eq('ativo', true)
      .order('inicio', { ascending: false }),
    cliente
      .from('lote')
      .select('nome, lote_composicao (cabecas)')
      .eq('fazenda_id', fazendaId)
      .eq('local_tipo', 'pasto')
      .eq('local_id', pastoId)
      .eq('situacao', 'ativo'),
  ]);
  const comErro = [avaliacoes, tratos, vedacoes, planejadas, lotes].find((resposta) => resposta.error !== null);
  if (comErro !== undefined) return falha(falhaDaConsulta(comErro.status));
  return sucesso({
    avaliacoes: avaliacoes.data ?? [],
    tratos: tratos.data ?? [],
    vedacoes: vedacoes.data ?? [],
    planejadas: planejadas.data ?? [],
    lotes: lotes.data ?? [],
  });
}

function montarFicha(linhas: LinhasDaFicha, operacoes: ReadonlyMap<string, string>): FichaDoPasto {
  const listaDeAvaliacoes = linhas.avaliacoes.flatMap((linha) => {
    const convertida = avaliacaoDaLinha(linha);
    return convertida === undefined ? [] : [convertida];
  });
  const listaDeTratos = linhas.tratos.flatMap((linha) => {
    const convertido = tratoDaLinha(linha, operacoes);
    return convertido === undefined ? [] : [convertido];
  });
  const listaDeVedacoes = vedacoesRealizadas(linhas.vedacoes);
  const listaDePlanejadas = vedacoesPlanejadas(linhas.planejadas);
  return {
    ultimaAvaliacao: listaDeAvaliacoes[0] ?? null,
    tratos: listaDeTratos,
    linhaDoTempo: eventosDaFicha({ avaliacoes: listaDeAvaliacoes, tratos: listaDeTratos, vedacoes: listaDeVedacoes }),
    vedacoesPlanejadas: listaDePlanejadas,
    vedacoesRealizadas: listaDeVedacoes,
    comparacaoDaVedacao: compararVedacaoPlanejada(
      listaDePlanejadas[0] ?? null,
      listaDeVedacoes.map(({ inicio, fim }) => ({ inicio, fim })),
    ),
    ocupacao: {
      lotes: linhas.lotes.map((linha) => ({
        nome: linha.nome,
        cabecas: linha.lote_composicao.reduce((soma, item) => soma + item.cabecas, 0),
      })),
    },
  };
}

async function lerFichaDoPasto(
  cliente: ClienteSupabase,
  fazendaId: string,
  pastoId: string,
): Promise<Resultado<FichaDoPasto, FalhaDeConexao>> {
  const linhas = await consultarLinhasDaFicha(cliente, fazendaId, pastoId);
  if (!linhas.ok) return linhas;
  const operacoes = await nomesDasOperacoes(cliente, linhas.valor.tratos);
  return sucesso(montarFicha(linhas.valor, operacoes));
}

export function criarLeitorDePastagemSupabase(cliente: ClienteSupabase) {
  return {
    lerPastos: async (fazendaId) =>
      lerResposta(
        await cliente
          .from('pasto')
          .select(COLUNAS_DO_PASTO)
          .eq('fazenda_id', fazendaId)
          .eq('ativo', true)
          .order('nome'),
        pastosDasLinhas,
      ),
    lerParametrosDosPastos: async (fazendaId) =>
      lerResposta(
        await cliente
          .from('pasto_parametro')
          .select(COLUNAS_DO_PARAMETRO_DO_PASTO)
          .eq('fazenda_id', fazendaId)
          .eq('ativo', true),
        (linhas) => converterTodas(linhas, parametrosDoPastoDaLinha),
      ),
    lerVedacoes: async (fazendaId) =>
      lerResposta(
        await cliente.from('periodo_vedacao').select(COLUNAS_DA_VEDACAO).eq('fazenda_id', fazendaId).eq('ativo', true),
        (linhas) => converterTodas(linhas, vedacaoDaLinha),
      ),
    lerFichaDoPasto: (fazendaId, pastoId) => lerFichaDoPasto(cliente, fazendaId, pastoId),
  } satisfies LeitorDePastagem;
}
