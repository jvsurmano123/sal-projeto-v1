import { esquemaDaRespostaDoPadraoDeTabela, type RespostaDoPadraoDeTabela } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type {
  ConteudoPublicadoDeTabela,
  LinhaDeCategoriaDoPadrao,
  LinhaDeCausaDoPadrao,
  LinhaDeInsumoDoPadrao,
  PadroesDeTabelaNaCentral,
  ResumoDosPadroesDeTabela,
  ResumoDoPadraoDeTabela,
} from '../../funcionalidades/padroes-maxima/portas.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';

type LinhaDaVersao = { readonly tipo: string; readonly numero: number; readonly vigente_desde: string | null };

const TIPOS = [
  'categorias',
  'racas',
  'causas_morte',
  'metas',
  'trilha',
  'insumos',
  'km_padrao',
  'modelos_sanitarios',
  'alertas',
  'saude',
  'roteiro_visita',
] as const;
const SEXOS = ['macho', 'femea'] as const;
const CLASSES = ['bezerros', 'garrotes', 'engorda', 'bezerras', 'novilhas_vacas'] as const;
const GRUPOS = ['doenca', 'intoxicacao', 'nutricional', 'reproducao', 'acidente', 'outros'] as const;
const TIPOS_DE_INSUMO = ['nucleo', 'ingrediente', 'pastagem', 'sanidade', 'dieta'] as const;

type Sexo = LinhaDeCategoriaDoPadrao['sexo'];
type Classe = LinhaDeCategoriaDoPadrao['classeTamanhoLote'];
type Grupo = LinhaDeCausaDoPadrao['grupo'];
type TipoDeInsumo = LinhaDeInsumoDoPadrao['tipo'];

function umDos<T extends string>(valores: ReadonlyArray<T>, valor: string | null): T | null {
  return valores.find((candidato) => candidato === valor) ?? null;
}

function resumoPorTipo(linhas: ReadonlyArray<LinhaDaVersao>): ResumoDosPadroesDeTabela {
  const de = (tipo: (typeof TIPOS)[number]): ResumoDoPadraoDeTabela | null => {
    const linha = linhas.find((candidata) => candidata.tipo === tipo);
    return linha === undefined || linha.vigente_desde === null
      ? null
      : { versao: linha.numero, publicadaEm: linha.vigente_desde };
  };
  return {
    categorias: de('categorias'),
    racas: de('racas'),
    causas: de('causas_morte'),
    metas: de('metas'),
    trilha: de('trilha'),
    insumos: de('insumos'),
    km: de('km_padrao'),
    modelosSanitarios: de('modelos_sanitarios'),
    alertas: de('alertas'),
    saude: de('saude'),
    roteiro: de('roteiro_visita'),
  };
}

function cabecalhoDaVersao(versao: { readonly numero: number; readonly vigente_desde: string | null } | null) {
  return { versao: versao?.numero ?? 0, publicadaEm: versao?.vigente_desde ?? null };
}

async function lerCategorias(
  cliente: ClienteSupabase,
  versao: { readonly numero: number; readonly vigente_desde: string | null } | null,
) {
  const { data, error } = await cliente
    .from('categoria_animal_vigente')
    .select('id, codigo, nome, sexo, ua_referencia, classe_tamanho_lote, tecnica')
    .order('ordem');
  if (error !== null) return falha({ codigo: 'falha_no_servidor' });
  return sucesso<ConteudoPublicadoDeTabela>({
    tipo: 'categorias',
    ...cabecalhoDaVersao(versao),
    categorias: data.map((linha) => ({
      id: linha.id,
      codigo: linha.codigo,
      nome: linha.nome,
      sexo: umDos<Exclude<Sexo, null>>(SEXOS, linha.sexo),
      uaReferencia: linha.ua_referencia,
      classeTamanhoLote: umDos<Exclude<Classe, null>>(CLASSES, linha.classe_tamanho_lote),
      tecnica: linha.tecnica,
    })),
  });
}

async function lerRacas(
  cliente: ClienteSupabase,
  versao: { readonly numero: number; readonly vigente_desde: string | null } | null,
) {
  const { data, error } = await cliente.from('raca_vigente').select('id, codigo, nome').order('ordem');
  if (error !== null) return falha({ codigo: 'falha_no_servidor' });
  return sucesso<ConteudoPublicadoDeTabela>({
    tipo: 'racas',
    ...cabecalhoDaVersao(versao),
    racas: data,
  });
}

async function lerCausas(
  cliente: ClienteSupabase,
  versao: { readonly numero: number; readonly vigente_desde: string | null } | null,
) {
  const { data, error } = await cliente
    .from('causa_morte_vigente')
    .select('id, codigo, nome, grupo, exige_descricao')
    .order('ordem');
  if (error !== null) return falha({ codigo: 'falha_no_servidor' });
  return sucesso<ConteudoPublicadoDeTabela>({
    tipo: 'causas_morte',
    ...cabecalhoDaVersao(versao),
    causasMorte: data.map((linha) => ({
      id: linha.id,
      codigo: linha.codigo,
      nome: linha.nome,
      grupo: umDos<Grupo>(GRUPOS, linha.grupo) ?? 'outros',
      exigeDescricao: linha.exige_descricao,
    })),
  });
}

async function lerInsumos(
  cliente: ClienteSupabase,
  versao: { readonly numero: number; readonly vigente_desde: string | null } | null,
) {
  const { data, error } = await cliente
    .from('insumo_catalogo_vigente')
    .select('id, codigo, nome, tipo, prazo_entrega_dias')
    .order('ordem');
  if (error !== null) return falha({ codigo: 'falha_no_servidor' });
  const insumos: Array<LinhaDeInsumoDoPadrao> = [];
  for (const linha of data) {
    const tipo = umDos<TipoDeInsumo>(TIPOS_DE_INSUMO, linha.tipo);
    if (tipo === null) return falha({ codigo: 'falha_no_servidor' });
    insumos.push({
      id: linha.id,
      codigo: linha.codigo,
      nome: linha.nome,
      tipo,
      prazoEntregaDias: linha.prazo_entrega_dias,
    });
  }
  return sucesso<ConteudoPublicadoDeTabela>({
    tipo: 'insumos',
    ...cabecalhoDaVersao(versao),
    insumos,
  });
}

export function criarPadroesDeTabelaSupabase(cliente: ClienteSupabase): PadroesDeTabelaNaCentral {
  return {
    lerResumo: async () => {
      const { data, error } = await cliente
        .from('padrao_versao_vigente')
        .select('tipo, numero, vigente_desde')
        .in('tipo', [...TIPOS]);
      return error === null ? sucesso(resumoPorTipo(data)) : falha({ codigo: 'falha_no_servidor' });
    },
    lerConteudo: async (tipo) => {
      const { data: versao, error } = await cliente
        .from('padrao_versao_vigente')
        .select('numero, vigente_desde')
        .eq('tipo', tipo)
        .maybeSingle();
      if (error !== null) return falha({ codigo: 'falha_no_servidor' });
      switch (tipo) {
        case 'categorias':
          return lerCategorias(cliente, versao);
        case 'racas':
          return lerRacas(cliente, versao);
        case 'causas_morte':
          return lerCausas(cliente, versao);
        case 'insumos':
          return lerInsumos(cliente, versao);
        case 'km_padrao':
          return falha({ codigo: 'indisponivel' });
      }
    },
    publicar: async (pedido) => {
      const chamada = await cliente.functions.invoke<RespostaDoPadraoDeTabela>('gerir-padrao-de-tabela', {
        body: {
          tipo: pedido.tipo,
          conteudo: pedido.conteudo,
          chaveDePedido: pedido.chaveDePedido,
        },
      });
      if (chamada.error !== null || chamada.data === null) return falha({ codigo: 'falha_no_servidor' });
      const resposta = esquemaDaRespostaDoPadraoDeTabela.safeParse(chamada.data);
      return resposta.success ? sucesso(resposta.data.versaoVigente) : falha({ codigo: 'falha_no_servidor' });
    },
  };
}
