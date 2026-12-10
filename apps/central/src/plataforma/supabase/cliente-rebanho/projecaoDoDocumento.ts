import type { DadosDaProjecaoDaTelaDeRebanho } from '@central/aplicacao';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { ehRegistro } from './payloadDoEvento.ts';

export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;
export const EPOCAS = [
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

export type ConteudoDaProjecao = Omit<
  DadosDaProjecaoDaTelaDeRebanho,
  'documento' | 'versaoBase' | 'detalheDaBase' | 'editando' | 'ano' | 'revisao'
>;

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
  return lista(valor).flatMap((item) => {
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
}

function simNao(valor: unknown): 'sim' | 'nao' {
  return valor === 'sim' ? 'sim' : 'nao';
}

function movimentoDaLinha(item: unknown): ConteudoDaProjecao['movimentos'][number] | undefined {
  const linha = registro(item);
  if (linha === undefined) return undefined;
  const mes = texto(linha['mes']);
  const tipo = texto(linha['tipo']);
  const categoria = texto(linha['categoria']);
  if (mes === undefined || tipo === undefined || categoria === undefined) return undefined;
  return {
    id: texto(linha['id']) ?? `${tipo}:${categoria}:${mes}`,
    mes,
    tipo,
    categoria,
    cabecas: numero(linha['cabecas']) ?? 0,
    pesoKg: numero(linha['pesoKg']) ?? 0,
    origem: texto(linha['origem']) ?? '',
    alterado: simNao(linha['alterado']),
    travado: simNao(linha['travado']),
  };
}

function movimentosDoConteudo(valor: unknown): ConteudoDaProjecao['movimentos'] {
  return lista(valor).flatMap((item) => {
    const movimento = movimentoDaLinha(item);
    return movimento === undefined ? [] : [movimento];
  });
}

function serieNeutra(
  meses: ReadonlyArray<string>,
  categorias: ConteudoDaProjecao['categorias'],
): DadosDaProjecaoDaTelaDeRebanho['serie'] {
  return meses.map((mes, indice) => {
    const total = categorias.reduce((soma, categoria) => soma + (categoria.meses[indice] ?? 0), 0);
    return { mes, atual: total, original: total, origem: 'reprojetado' };
  });
}

export function conteudoDoJson(valor: unknown): ConteudoDaProjecao | undefined {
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
    movimentos: movimentosDoConteudo(linha['movimentos']),
    serie: serieNeutra(meses, categorias),
    mesAtual: numero(linha['mesAtual']) ?? 0,
    anoOriginal: texto(linha['anoOriginal']) ?? '',
  };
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
    indices: [],
    categorias,
    alteradas: [],
    movimentos: [],
    serie: serieNeutra(MESES, categorias),
    mesAtual: 0,
    anoOriginal: `rebanho planejado do PAN ${String(ano)}`,
  };
}

export async function conteudoPadrao(cliente: ClienteSupabase, fazendaId: string): Promise<ConteudoDaProjecao> {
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
