import type { DadosDaProjecaoDaTelaDeRebanho, FalhaDeConexao, Relogio } from '@central/aplicacao';
import { sucesso, type Resultado } from '@central/dominio';
import { diaDeHoje } from '../leitorDaRegiaoSupabase.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { ehRegistro } from './payloadDoEvento.ts';

export type ConteudoDaProjecao = Omit<
  DadosDaProjecaoDaTelaDeRebanho,
  'documento' | 'versaoBase' | 'detalheDaBase' | 'editando' | 'ano' | 'revisao'
>;

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;
const EPOCAS = [
  'aguas',
  'aguas',
  'aguas',
  'aguas',
  'seca',
  'seca',
  'seca',
  'seca',
  'seca',
  'seca',
  'aguas',
  'aguas',
] as const;
const INDICES_PADRAO: ConteudoDaProjecao['indices'] = [
  { id: 'natalidade', rotulo: 'Natalidade', sufixo: '%', sugerido: 78, valor: 78 },
  { id: 'mortalidade-bezerros', rotulo: 'Mortalidade · bezerros', sufixo: '%', sugerido: 3.5, valor: 3.5 },
  { id: 'mortalidade-adultos', rotulo: 'Mortalidade · adultos', sufixo: '%', sugerido: 1.2, valor: 1.2 },
  { id: 'desmama', rotulo: 'Desmama', sufixo: '% · mar', sugerido: 76, valor: 76 },
  { id: 'descarte', rotulo: 'Descarte de vacas', sufixo: '% · mai', sugerido: 9, valor: 9 },
];

type LinhaDoRebanhoDoPan = {
  readonly mes: number;
  readonly cabecas: number;
  readonly categoria_animal: { readonly codigo: string; readonly nome: string } | null;
};

function numero(valor: unknown): number | undefined {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;
}

function texto(valor: unknown): string | undefined {
  return typeof valor === 'string' ? valor : undefined;
}

function lista(valor: unknown): ReadonlyArray<unknown> {
  return Array.isArray(valor) ? valor : [];
}

function registro(valor: unknown) {
  return ehRegistro(valor) ? valor : undefined;
}

function categoriasDoConteudo(valor: unknown): ConteudoDaProjecao['categorias'] {
  return lista(valor).flatMap((item) => {
    const linha = registro(item);
    const nome = texto(linha?.['nome']);
    if (linha === undefined || nome === undefined) return [];
    return [
      {
        nome,
        meses: lista(linha['meses']).map((mes) => numero(mes) ?? 0),
        movimento: texto(linha['movimento']) ?? '—',
      },
    ];
  });
}

function indicesDoConteudo(valor: unknown): ConteudoDaProjecao['indices'] {
  const lidos = lista(valor).flatMap((item) => {
    const linha = registro(item);
    const id = texto(linha?.['id']);
    const rotulo = texto(linha?.['rotulo']);
    if (linha === undefined || id === undefined || rotulo === undefined) return [];
    return [
      {
        id,
        rotulo,
        sufixo: texto(linha['sufixo']) ?? '',
        sugerido: numero(linha['sugerido']) ?? 0,
        valor: numero(linha['valor']) ?? 0,
      },
    ];
  });
  return lidos.length === 0 ? INDICES_PADRAO : lidos;
}

function serieDasCategorias(
  meses: ReadonlyArray<string>,
  categorias: ConteudoDaProjecao['categorias'],
): ConteudoDaProjecao['serie'] {
  return meses.map((mes, indice) => ({
    mes,
    atual: categorias.reduce((total, categoria) => total + (categoria.meses[indice] ?? 0), 0),
    original: categorias.reduce((total, categoria) => total + (categoria.meses[indice] ?? 0), 0),
  }));
}

function conteudoDoJson(valor: unknown): ConteudoDaProjecao | undefined {
  const linha = registro(valor);
  if (linha === undefined) return undefined;
  const meses = lista(linha['meses']).map((mes) => texto(mes) ?? '');
  const categorias = categoriasDoConteudo(linha['categorias']);
  return {
    meses,
    epocas: lista(linha['epocas']).map((epoca) => (epoca === 'seca' ? 'seca' : 'aguas')),
    indices: indicesDoConteudo(linha['indices']),
    categorias,
    alteradas: [],
    movimentos: [],
    serie: serieDasCategorias(meses, categorias),
    mesAtual: numero(linha['mesAtual']) ?? 0,
    anoOriginal: texto(linha['anoOriginal']) ?? '',
  };
}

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

function projecaoDoPan(linhas: ReadonlyArray<LinhaDoRebanhoDoPan>, ano: number): ConteudoDaProjecao {
  const porCategoria = new Map<string, { nome: string; meses: number[] }>();
  for (const linha of linhas) {
    if (linha.categoria_animal === null || linha.categoria_animal.codigo === 'a_revisar') continue;
    const atual = porCategoria.get(linha.categoria_animal.codigo) ?? {
      nome: linha.categoria_animal.nome,
      meses: Array.from({ length: 12 }, () => 0),
    };
    atual.meses[linha.mes - 1] = (atual.meses[linha.mes - 1] ?? 0) + linha.cabecas;
    porCategoria.set(linha.categoria_animal.codigo, atual);
  }
  const categorias = [...porCategoria.values()].map((categoria) => ({
    nome: categoria.nome,
    meses: categoria.meses,
    movimento: '—',
  }));
  return {
    meses: [...MESES],
    epocas: [...EPOCAS],
    indices: INDICES_PADRAO,
    categorias,
    alteradas: [],
    movimentos: [],
    serie: MESES.map((mes, indice) => ({
      mes,
      atual: categorias.reduce((total, categoria) => total + (categoria.meses[indice] ?? 0), 0),
      original: categorias.reduce((total, categoria) => total + (categoria.meses[indice] ?? 0), 0),
    })),
    mesAtual: 0,
    anoOriginal: `rebanho planejado do PAN ${String(ano)}`,
  };
}

async function conteudoPadrao(cliente: ClienteSupabase, fazendaId: string): Promise<ConteudoDaProjecao> {
  const documento = await cliente
    .from('documento')
    .select('id, ano, versao_publicada_id')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'pan')
    .not('versao_publicada_id', 'is', null)
    .order('ano', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (documento.error !== null || documento.data === null || documento.data.versao_publicada_id === null) {
    return projecaoDoPan([], 0);
  }
  const rebanho = await cliente
    .from('pan_rebanho_planejado')
    .select('mes, cabecas, categoria_animal (codigo, nome)')
    .eq('documento_versao_id', documento.data.versao_publicada_id);
  return rebanho.error === null ? projecaoDoPan(rebanho.data, documento.data.ano ?? 0) : projecaoDoPan([], 0);
}

type DocumentoLido = Awaited<ReturnType<typeof versaoDoDocumento>>;

function detalheDaBase(vigenteDesde: string | null | undefined): string {
  if (vigenteDesde === null || vigenteDesde === undefined) return 'sem versão publicada';
  return `publicada em ${vigenteDesde.slice(8, 10)}/${vigenteDesde.slice(5, 7)}`;
}

async function conteudoDoDocumento(
  cliente: ClienteSupabase,
  fazendaId: string,
  lida: Exclude<DocumentoLido, { readonly falha: unknown }>,
): Promise<ConteudoDaProjecao> {
  const doRascunho = conteudoDoJson(lida.rascunho?.entrada);
  if (doRascunho !== undefined) return doRascunho;
  const daPublicada = conteudoDoJson(lida.publicada?.entrada);
  return daPublicada ?? conteudoPadrao(cliente, fazendaId);
}

export async function lerProjecaoDaPagina(
  cliente: ClienteSupabase,
  fazendaId: string,
  relogio: Relogio,
): Promise<Resultado<DadosDaProjecaoDaTelaDeRebanho, FalhaDeConexao>> {
  const lida = await versaoDoDocumento(cliente, fazendaId);
  if ('falha' in lida) return { ok: false, erro: lida.falha };
  const hoje = diaDeHoje(relogio);
  const ano = Number(hoje.slice(0, 4)) + 1;
  const conteudo = await conteudoDoDocumento(cliente, fazendaId, lida);
  const versaoBase = lida.publicada?.numero ?? 0;
  const detalhe = detalheDaBase(lida.publicada?.vigente_desde);
  return sucesso({
    ...conteudo,
    documento: `Projeção de rebanho ${String(ano)}`,
    versaoBase,
    ano,
    revisao: lida.documento?.revisao ?? 0,
    detalheDaBase: detalhe,
    editando: 'você (trava até publicar)',
  });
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
