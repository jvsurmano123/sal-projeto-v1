import type {
  CategoriaDaProjecaoDaTelaDeRebanho,
  FalhaDeConexao,
  IndiceDaProjecaoDaTelaDeRebanho,
  PontoDaSerieDaTelaDeRebanho,
} from '@central/aplicacao';
import {
  CATEGORIAS_ANIMAIS,
  falha,
  indicesDoHistorico,
  projetarRebanho,
  sucesso,
  type CategoriaAnimal,
  type EventoDoHistoricoDaProjecao,
  type IndicesDaProjecao,
  type MovimentoDaProjecao,
  type RebanhoPorCategoria,
  type Resultado,
} from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;
const DIAS_DO_HISTORICO = 365;
const MILISSEGUNDOS_POR_DIA = 86_400_000;

export type RebanhoAtual = {
  readonly porCodigo: RebanhoPorCategoria;
  readonly nomes: ReadonlyMap<string, string>;
};

export type ConteudoDaTela = {
  readonly indices: readonly IndiceDaProjecaoDaTelaDeRebanho[];
  readonly categorias: readonly CategoriaDaProjecaoDaTelaDeRebanho[];
  readonly movimentos: ReadonlyArray<{
    readonly mes: string;
    readonly tipo: string;
    readonly categoria: string;
    readonly cabecas: number;
  }>;
  readonly anoOriginal: string;
};

type LinhaDaComposicao = {
  readonly cabecas: number;
  readonly categoria_animal: { readonly codigo: string } | null;
};

async function lerComposicoes(cliente: ClienteSupabase, fazendaId: string) {
  return cliente
    .from('lote_composicao')
    .select('cabecas, categoria_animal!inner(codigo), lote!inner(situacao)')
    .eq('fazenda_id', fazendaId)
    .eq('lote.situacao', 'ativo');
}

async function lerNomes(cliente: ClienteSupabase) {
  return cliente.from('categoria_animal_vigente').select('codigo, nome');
}

function somarComposicoes(linhas: ReadonlyArray<LinhaDaComposicao>): Record<string, number> {
  const porCodigo: Record<string, number> = {};
  for (const linha of linhas) {
    const codigo = linha.categoria_animal?.codigo;
    if (codigo === undefined) continue;
    porCodigo[codigo] = (porCodigo[codigo] ?? 0) + linha.cabecas;
  }
  return porCodigo;
}

export async function lerRebanhoAtual(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Resultado<RebanhoAtual, FalhaDeConexao>> {
  const [composicoes, categorias] = await Promise.all([lerComposicoes(cliente, fazendaId), lerNomes(cliente)]);
  if (composicoes.error !== null) return falha(falhaDaConsulta(composicoes.status));
  if (categorias.error !== null) return falha(falhaDaConsulta(categorias.status));
  const nomes = new Map(categorias.data.map((linha) => [linha.codigo, linha.nome]));
  return sucesso({ porCodigo: somarComposicoes(composicoes.data), nomes });
}

export async function lerEventosDoHistorico(
  cliente: ClienteSupabase,
  fazendaId: string,
  hoje: string,
): Promise<Resultado<ReadonlyArray<EventoDoHistoricoDaProjecao>, FalhaDeConexao>> {
  const desde = new Date(new Date(`${hoje}T12:00:00Z`).getTime() - DIAS_DO_HISTORICO * MILISSEGUNDOS_POR_DIA)
    .toISOString()
    .slice(0, 10);
  const resposta = await cliente
    .from('evento')
    .select('tipo, dia_fato, payload')
    .eq('fazenda_id', fazendaId)
    .eq('situacao', 'aceito')
    .in('tipo', ['nascimento', 'morte', 'desmama', 'compra', 'venda', 'abate'])
    .gte('dia_fato', desde);
  return resposta.error === null
    ? sucesso(resposta.data.map((linha) => ({ tipo: linha.tipo, diaFato: linha.dia_fato, payload: linha.payload })))
    : falha(falhaDaConsulta(resposta.status));
}

function mesDaSerie(mes: string): number {
  const normalizado = mes.toLowerCase().slice(0, 3);
  return MESES.findIndex((nome) => nome === normalizado);
}

const CATEGORIAS: ReadonlySet<string> = new Set(CATEGORIAS_ANIMAIS);

function ehCategoria(codigo: string): codigo is CategoriaAnimal {
  return CATEGORIAS.has(codigo);
}

function codigoDaCategoria(categoria: string, nomes: ReadonlyMap<string, string>): CategoriaAnimal | undefined {
  const doNome = [...nomes].find(([, nome]) => nome === categoria)?.[0] ?? categoria;
  return ehCategoria(doNome) ? doNome : undefined;
}

export function movimentosDaProjecao(
  movimentos: ConteudoDaTela['movimentos'],
  nomes: ReadonlyMap<string, string>,
): ReadonlyArray<MovimentoDaProjecao> {
  return movimentos.flatMap((movimento) => {
    const mes = mesDaSerie(movimento.mes);
    const categoria = codigoDaCategoria(movimento.categoria, nomes);
    const tipo = movimento.tipo.toLowerCase();
    if (mes < 0 || categoria === undefined) return [];
    if (tipo !== 'compra' && tipo !== 'venda' && tipo !== 'abate') return [];
    return [{ mes, tipo, categoria, cabecas: movimento.cabecas }];
  });
}

const IDS_DOS_INDICES: ReadonlyArray<{
  readonly id: keyof IndicesDaProjecao;
  readonly rotulo: string;
  readonly sufixo: string;
}> = [
  { id: 'natalidade', rotulo: 'Natalidade', sufixo: '%' },
  { id: 'mortalidadeBezerros', rotulo: 'Mortalidade · bezerros', sufixo: '%' },
  { id: 'mortalidadeAdultos', rotulo: 'Mortalidade · adultos', sufixo: '%' },
  { id: 'desmama', rotulo: 'Desmama', sufixo: '% · mar' },
  { id: 'descarte', rotulo: 'Descarte de vacas', sufixo: '% · mai' },
  { id: 'compras', rotulo: 'Compras', sufixo: 'cab' },
  { id: 'vendas', rotulo: 'Vendas', sufixo: 'cab' },
];

export function indicesDaProjecao(
  sugeridos: IndicesDaProjecao,
  conteudo: ConteudoDaTela,
): { readonly valores: IndicesDaProjecao; readonly tela: readonly IndiceDaProjecaoDaTelaDeRebanho[] } {
  const salvos = new Map(conteudo.indices.map((indice) => [indice.id, indice.valor]));
  const valor = (id: keyof IndicesDaProjecao) => salvos.get(id) ?? sugeridos[id];
  const valores: IndicesDaProjecao = {
    natalidade: valor('natalidade'),
    mortalidadeBezerros: valor('mortalidadeBezerros'),
    mortalidadeAdultos: valor('mortalidadeAdultos'),
    desmama: valor('desmama'),
    descarte: valor('descarte'),
    compras: valor('compras'),
    vendas: valor('vendas'),
  };
  const tela = IDS_DOS_INDICES.map((indice) => ({
    id: indice.id,
    rotulo: indice.rotulo,
    sufixo: indice.sufixo,
    sugerido: sugeridos[indice.id],
    valor: valores[indice.id],
  }));
  return { valores, tela };
}

export function projetar(entrada: {
  readonly rebanho: RebanhoPorCategoria;
  readonly indices: IndicesDaProjecao;
  readonly movimentos: ReadonlyArray<MovimentoDaProjecao>;
  readonly mesAtual: number;
}): ReadonlyArray<RebanhoPorCategoria> {
  return projetarRebanho({
    rebanhoAtual: entrada.rebanho,
    indices: entrada.indices,
    movimentos: entrada.movimentos,
    mesInicial: entrada.mesAtual,
  }).meses;
}

export function indicesSugeridos(
  eventos: ReadonlyArray<EventoDoHistoricoDaProjecao>,
  rebanho: RebanhoPorCategoria,
): IndicesDaProjecao {
  return indicesDoHistorico({ eventos, rebanhoAtual: rebanho });
}

export function totalDoMes(rebanho: RebanhoPorCategoria): number {
  return Object.values(rebanho).reduce((total, cabecas) => total + cabecas, 0);
}

export function totaisDosMeses(meses: ReadonlyArray<RebanhoPorCategoria>): ReadonlyArray<number> {
  return meses.map(totalDoMes);
}

export function categoriasDaProjecao(
  meses: ReadonlyArray<RebanhoPorCategoria>,
  nomes: ReadonlyMap<string, string>,
): ReadonlyArray<CategoriaDaProjecaoDaTelaDeRebanho> {
  return CATEGORIAS_ANIMAIS.filter(
    (codigo) => nomes.has(codigo) && meses.some((mes) => (mes[codigo] ?? 0) > 0),
  ).map((codigo) => ({
    nome: nomes.get(codigo) ?? codigo,
    meses: meses.map((mes) => mes[codigo] ?? 0),
    movimento: '—',
  }));
}

export function originaisDosMeses(
  categorias: ReadonlyArray<{ readonly meses: ReadonlyArray<number> }>,
): ReadonlyArray<number> {
  return MESES.map((_mes, indice) =>
    categorias.reduce((total, categoria) => total + (categoria.meses.at(indice) ?? 0), 0),
  );
}

export function reaisDoAno(): ReadonlyArray<number | null> {
  return MESES.map(() => null);
}

export function serieDaProjecao(entrada: {
  readonly atuais: ReadonlyArray<number>;
  readonly originais: ReadonlyArray<number>;
  readonly reais: ReadonlyArray<number | null>;
  readonly mesAtual: number;
  readonly temRebanho: 'sim' | 'nao';
}): ReadonlyArray<PontoDaSerieDaTelaDeRebanho> {
  return MESES.map((mes, indice) => {
    const original = entrada.originais[indice] ?? 0;
    if (indice <= entrada.mesAtual) {
      const real = entrada.reais[indice] ?? null;
      return real === null
        ? { mes, atual: null, original, origem: 'sem-base' }
        : { mes, atual: real, original, origem: 'real' };
    }
    return entrada.temRebanho === 'sim'
      ? { mes, atual: entrada.atuais[indice] ?? 0, original, origem: 'reprojetado' }
      : { mes, atual: null, original, origem: 'sem-base' };
  });
}

export function somaDoConteudo(categorias: ConteudoDaTela['categorias'], indice: number): number {
  return categorias.reduce((total, categoria) => total + (categoria.meses.at(indice) ?? 0), 0);
}

export function temRebanho(rebanho: RebanhoPorCategoria): boolean {
  return Object.values(rebanho).some((cabecas) => typeof cabecas === 'number' && cabecas > 0);
}
