import {
  CATEGORIAS_ANIMAIS,
  criarCabecas,
  criarPesoMedio,
  criarTabelaDeUaDeReferencia,
  uaDoLote,
  type CategoriaAnimal,
  type CategoriaDoLote,
  type ComposicaoDoLote,
  type TabelaDeUaDeReferencia,
} from '@central/dominio';
import type {
  LinhaDaCategoriaAnimal,
  LinhaDaComposicaoDoLote,
  LinhaDoLoteDaPagina,
  LinhaDoLoteParaCadastro,
  LinhaDoSuplementoDoRebanho,
} from './linhas.ts';

const CATEGORIA_A_REVISAR = 'a_revisar';

const CATEGORIAS_DO_LOTE: Readonly<Record<CategoriaDoLote, true>> = {
  bezerro_mamando: true,
  bezerra_mamando: true,
  bezerro_desmamado: true,
  bezerra_desmamada: true,
  garrote: true,
  tourinho: true,
  novilha: true,
  boi_magro: true,
  novilha_erada: true,
  boi_terminacao: true,
  vaca_solteira: true,
  vaca_prenhe: true,
  vaca_com_cria: true,
  primipara: true,
  vaca_descarte: true,
  touro: true,
  touro_descarte: true,
  rufiao: true,
  a_revisar: true,
};

export function ehCategoriaDoLote(codigo: string): codigo is CategoriaDoLote {
  return Object.hasOwn(CATEGORIAS_DO_LOTE, codigo);
}

export function categoriaDoLoteOuRevisar(codigo: string | undefined): CategoriaDoLote {
  return codigo !== undefined && ehCategoriaDoLote(codigo) ? codigo : CATEGORIA_A_REVISAR;
}

function valorOuZero(porCodigo: ReadonlyMap<string, number | null>, categoria: CategoriaAnimal): number {
  return porCodigo.get(categoria) ?? 0;
}

function valoresDaTabela(porCodigo: ReadonlyMap<string, number | null>) {
  return {
    bezerro_mamando: valorOuZero(porCodigo, 'bezerro_mamando'),
    bezerra_mamando: valorOuZero(porCodigo, 'bezerra_mamando'),
    bezerro_desmamado: valorOuZero(porCodigo, 'bezerro_desmamado'),
    bezerra_desmamada: valorOuZero(porCodigo, 'bezerra_desmamada'),
    garrote: valorOuZero(porCodigo, 'garrote'),
    tourinho: valorOuZero(porCodigo, 'tourinho'),
    novilha: valorOuZero(porCodigo, 'novilha'),
    boi_magro: valorOuZero(porCodigo, 'boi_magro'),
    novilha_erada: valorOuZero(porCodigo, 'novilha_erada'),
    boi_terminacao: valorOuZero(porCodigo, 'boi_terminacao'),
    vaca_solteira: valorOuZero(porCodigo, 'vaca_solteira'),
    vaca_prenhe: valorOuZero(porCodigo, 'vaca_prenhe'),
    vaca_com_cria: valorOuZero(porCodigo, 'vaca_com_cria'),
    primipara: valorOuZero(porCodigo, 'primipara'),
    vaca_descarte: valorOuZero(porCodigo, 'vaca_descarte'),
    touro: valorOuZero(porCodigo, 'touro'),
    touro_descarte: valorOuZero(porCodigo, 'touro_descarte'),
    rufiao: valorOuZero(porCodigo, 'rufiao'),
  };
}

export function montarTabelaDeUa(linhas: ReadonlyArray<LinhaDaCategoriaAnimal>): TabelaDeUaDeReferencia | undefined {
  const publicadas = linhas.filter(({ padrao_versao }) => padrao_versao?.estado === 'publicada');
  const ultima = publicadas.reduce<number | undefined>(
    (maior, linha) =>
      maior === undefined || (linha.padrao_versao?.numero ?? 0) > maior ? linha.padrao_versao?.numero : maior,
    undefined,
  );
  const porCodigo = new Map(
    publicadas
      .filter(({ padrao_versao }) => padrao_versao?.numero === ultima)
      .map((linha) => [linha.codigo, linha.ua_referencia]),
  );
  if (CATEGORIAS_ANIMAIS.some((categoria) => !porCodigo.has(categoria))) return undefined;
  const tabela = criarTabelaDeUaDeReferencia(valoresDaTabela(porCodigo));
  return tabela.ok ? tabela.valor : undefined;
}

export function composicaoDaLinha(linhas: ReadonlyArray<LinhaDaComposicaoDoLote>): ComposicaoDoLote {
  return linhas.flatMap((linha) => {
    const cabecas = criarCabecas(linha.cabecas);
    if (!cabecas.ok) return [];
    const categoria = categoriaDoLoteOuRevisar(linha.categoria_animal?.codigo);
    if (linha.peso_medio_kg === null) return [{ categoria, cabecas: cabecas.valor }];
    const peso = criarPesoMedio(linha.peso_medio_kg, linha.peso_estimado ? 'estimado' : 'pesagem');
    return peso.ok ? [{ categoria, cabecas: cabecas.valor, pesoMedio: peso.valor }] : [];
  });
}

export function pesoDasLinhas(
  linhas: ReadonlyArray<LinhaDaComposicaoDoLote>,
): { readonly quilos: number; readonly dia: string } | undefined {
  const pesadas = linhas.filter(
    (linha): linha is LinhaDaComposicaoDoLote & { readonly peso_medio_kg: number; readonly peso_data: string } =>
      linha.peso_medio_kg !== null && linha.peso_data !== null && linha.cabecas > 0,
  );
  if (pesadas.length === 0) return undefined;
  const cabecas = pesadas.reduce((total, linha) => total + linha.cabecas, 0);
  const quilos = pesadas.reduce((total, linha) => total + linha.cabecas * linha.peso_medio_kg, 0) / cabecas;
  const dia =
    pesadas
      .map((linha) => linha.peso_data)
      .sort()
      .at(-1) ?? '';
  return { quilos, dia };
}

export function resumoDaComposicao(linhas: ReadonlyArray<LinhaDaComposicaoDoLote>): string {
  return linhas
    .map((linha) => ({ nome: linha.categoria_animal?.nome ?? 'A revisar', cabecas: linha.cabecas }))
    .sort((a, b) => b.cabecas - a.cabecas)
    .slice(0, 3)
    .map(({ nome, cabecas }) => `${nome} ${String(cabecas)}`)
    .join(' · ');
}

export function categoriaDominante(linhas: ReadonlyArray<LinhaDaComposicaoDoLote>): string {
  const somadas = new Map<string, number>();
  for (const linha of linhas) {
    const nome = linha.categoria_animal?.nome ?? 'A revisar';
    somadas.set(nome, (somadas.get(nome) ?? 0) + linha.cabecas);
  }
  let dominante = 'A revisar';
  let maior = 0;
  for (const [nome, cabecas] of somadas) {
    if (cabecas > maior) {
      maior = cabecas;
      dominante = nome;
    }
  }
  return dominante;
}

export function totalDeCabecas(linhas: ReadonlyArray<LinhaDaComposicaoDoLote>): number {
  return linhas.reduce((total, linha) => total + linha.cabecas, 0);
}

export function uaDasLinhas(
  linhas: ReadonlyArray<LinhaDaComposicaoDoLote>,
  tabela: TabelaDeUaDeReferencia | undefined,
): { readonly ua: number; readonly estimada: 'sim' | 'nao' } {
  if (tabela === undefined) return { ua: 0, estimada: 'sim' };
  const ua = uaDoLote(composicaoDaLinha(linhas), tabela);
  return ua.situacao === 'com_base'
    ? { ua: Math.round(ua.unidadesAnimais), estimada: ua.origem === 'estimado' ? 'sim' : 'nao' }
    : { ua: 0, estimada: 'sim' };
}

export function metaDoLote(
  lote: LinhaDoLoteDaPagina,
  suplementos: ReadonlyMap<string, LinhaDoSuplementoDoRebanho>,
): { readonly suplemento: string | null; readonly gramas: number | null } {
  const primeiro = lote.lote_cocho[0];
  if (primeiro === undefined) return { suplemento: null, gramas: null };
  const suplemento = suplementos.get(primeiro.suplemento_id);
  return { suplemento: suplemento?.nome ?? null, gramas: suplemento?.consumo_referencia_g ?? null };
}

export function composicaoParaDetalhe(linhas: ReadonlyArray<LinhaDaComposicaoDoLote>) {
  return linhas.map((linha) => ({
    categoria: linha.categoria_animal?.nome ?? 'A revisar',
    sexo: linha.sexo === 'macho' ? 'Macho' : linha.sexo === 'femea' ? 'Fêmea' : '—',
    era: linha.era.slice(0, 7).split('-').reverse().join('/'),
    raca: linha.raca_fazenda?.nome ?? linha.raca?.nome ?? '—',
    cabecas: linha.cabecas,
    pesoKg: linha.peso_medio_kg,
  }));
}

export function nomesDeLotes(lotes: ReadonlyArray<LinhaDoLoteParaCadastro>): ReadonlyMap<string, string> {
  return new Map(lotes.map((lote) => [lote.id, `${lote.codigo} · ${lote.nome}`]));
}
