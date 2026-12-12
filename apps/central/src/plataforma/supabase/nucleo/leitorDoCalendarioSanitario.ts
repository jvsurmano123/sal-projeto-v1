import type {
  DadosDaTela,
  DadosDoCalendarioSanitarioDaTelaDePlanos,
  ItemDoCalendarioDaTelaDePlanos,
  Leitura,
  Relogio,
} from '@central/aplicacao';
import { esquemaDoConteudoDoPadraoDocumental } from '@central/contratos';
import { falha, sucesso, type Fuso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { anoDoProximoPlano } from './anoDoPlano.ts';
import { calendarioSanitarioDoLido } from './calendarioSanitario.ts';
import { lerCategoriasDaVersao } from './categoriasDaVersao.ts';
import { itensDaEntradaDoCalendario } from './entradaDoCalendario.ts';

const COLUNAS_DO_DOCUMENTO =
  'id, revisao, documento_versao!documento_versao_documento_id_fk (id, numero, estado, vigente_desde, entrada)';
const FALHA_NO_SERVIDOR = { codigo: 'falha_no_servidor' } as const;

type Dependencias = {
  readonly cliente: ClienteSupabase;
  readonly relogio: Relogio;
  readonly lerFuso: (fazendaId: string) => Promise<Fuso>;
};

function itemDaLinha(linha: {
  readonly categoria_id: string | null;
  readonly mes: number | null;
  readonly produto_id: string | null;
  readonly dose: number | null;
  readonly unidade_dose: string | null;
  readonly obrigatorio: boolean | null;
}) {
  return itensDaEntradaDoCalendario({
    itens: [
      {
        categoriaId: linha.categoria_id,
        mes: linha.mes,
        produtoId: linha.produto_id,
        dose: linha.dose,
        unidadeDose: linha.unidade_dose,
        obrigatorio: linha.obrigatorio,
      },
    ],
  })?.[0];
}

async function lerModelosVigentes(cliente: ClienteSupabase) {
  const versao = await cliente
    .from('padrao_versao_vigente')
    .select('id, numero')
    .eq('tipo', 'modelos_sanitarios')
    .maybeSingle();
  if (versao.error !== null || versao.data === null) {
    return { error: versao.error, status: versao.status, data: null };
  }
  const documento = await cliente.from('padrao_documento').select('conteudo').eq('padrao_versao_id', versao.data.id);
  return {
    error: documento.error,
    status: documento.status,
    data: documento.error === null ? [{ numero: versao.data.numero, padrao_documento: documento.data }] : null,
  };
}

type DocumentoLido = { readonly documento_versao?: ReadonlyArray<LinhaDaVersaoDoCalendario> } | null;

function idsForaDasConhecidas(documento: DocumentoLido, conhecidas: ReadonlyArray<{ readonly id: string }>) {
  const ids = new Set(conhecidas.map((categoria) => categoria.id));
  const itens = versoesDoDocumento(documento).itensDoRascunho ?? [];
  return [...new Set(itens.map((item) => item.categoriaId))].filter((id) => !ids.has(id));
}

async function lerCategoriasAnteriores(
  cliente: ClienteSupabase,
  documento: DocumentoLido,
  conhecidas: ReadonlyArray<{ readonly id: string }>,
) {
  const ids = idsForaDasConhecidas(documento, conhecidas);
  if (ids.length === 0) return { error: null, status: 200, data: [] };
  return cliente.from('categoria_animal').select('id, codigo, nome, tecnica').in('id', ids);
}

async function lerDoBanco(cliente: ClienteSupabase, fazendaId: string, ano: number) {
  const documento = await cliente
    .from('documento')
    .select(COLUNAS_DO_DOCUMENTO)
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'calendario_sanitario')
    .eq('ano', ano)
    .maybeSingle();
  const publicada = documento.data === null ? undefined : versoesDoDocumento(documento.data).publicada;
  const [vigentes, categoriasVigentes, categoriasPublicadas, produtos, modelos] = await Promise.all([
    cliente
      .from('calendario_sanitario_item_vigente')
      .select('categoria_id, mes, produto_id, dose, unidade_dose, obrigatorio')
      .eq('fazenda_id', fazendaId)
      .eq('ano', ano),
    cliente
      .from('categoria_animal_vigente')
      .select('id, codigo, nome, tecnica, ordem')
      .eq('tecnica', false)
      .order('ordem'),
    publicada === undefined
      ? Promise.resolve({ ok: true as const, valor: [] })
      : lerCategoriasDaVersao(cliente, publicada.id),
    cliente
      .from('insumo_fazenda')
      .select('id, nome')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'sanidade')
      .eq('ativo', true)
      .order('nome'),
    lerModelosVigentes(cliente),
  ]);
  const conhecidas = [
    ...(categoriasVigentes.data ?? []),
    ...(categoriasPublicadas.ok ? categoriasPublicadas.valor : []),
  ];
  const categoriasAnteriores = await lerCategoriasAnteriores(cliente, documento.data, conhecidas);
  return { documento, vigentes, categoriasVigentes, categoriasPublicadas, categoriasAnteriores, produtos, modelos };
}

type Lido = Awaited<ReturnType<typeof lerDoBanco>>;

function itensPublicadosDas(linhas: Lido['vigentes']['data']): readonly ItemDoCalendarioDaTelaDePlanos[] | undefined {
  const itens: ItemDoCalendarioDaTelaDePlanos[] = [];
  for (const linha of linhas ?? []) {
    const item = itemDaLinha(linha);
    if (item === undefined) return undefined;
    itens.push(item);
  }
  return itens;
}

type LinhaDaVersaoDoCalendario = {
  readonly id: string;
  readonly numero: number;
  readonly estado: string;
  readonly vigente_desde: string | null;
  readonly entrada: unknown;
};

function versoesDoDocumento(documento: DocumentoLido) {
  const versoes = documento?.documento_versao ?? [];
  const publicada = versoes.filter((versao) => versao.estado === 'publicada').sort((a, b) => b.numero - a.numero)[0];
  const rascunho = versoes.find((versao) => versao.estado !== 'publicada');
  return { publicada, itensDoRascunho: rascunho === undefined ? null : itensDaEntradaDoCalendario(rascunho.entrada) };
}

type LinhaDoModeloPublicado = {
  readonly numero: number;
  readonly padrao_documento?: ReadonlyArray<{ readonly conteudo: unknown }> | null;
};

function modelosDaVersao(
  linhas: ReadonlyArray<LinhaDoModeloPublicado> | null,
): ReadonlyArray<{ readonly id: string; readonly nome: string; readonly origem: string }> {
  const linha = linhas?.[0];
  const conteudo = linha?.padrao_documento?.[0]?.conteudo;
  if (linha === undefined || conteudo === undefined) return [];
  const lido = esquemaDoConteudoDoPadraoDocumental.safeParse(conteudo);
  if (!lido.success || lido.data.tipo !== 'modelos_sanitarios') return [];
  const origem = `Padrão Máxima v${String(linha.numero)}`;
  return lido.data.itens.map((item) => ({ id: item.id, nome: item.procedimento, origem }));
}

function calendarioDoBanco(ano: number, lido: Lido) {
  const { publicada, itensDoRascunho } = versoesDoDocumento(lido.documento.data);
  const itensPublicados = itensPublicadosDas(lido.vigentes.data);
  if (itensDoRascunho === undefined || itensPublicados === undefined || !lido.categoriasPublicadas.ok) return undefined;
  return calendarioSanitarioDoLido({
    ano,
    revisao: lido.documento.data?.revisao ?? null,
    categorias: lido.categoriasVigentes.data ?? [],
    categoriasPublicadas: lido.categoriasPublicadas.valor,
    categoriasAnteriores: lido.categoriasAnteriores.data ?? [],
    produtos: lido.produtos.data ?? [],
    modelos: modelosDaVersao(lido.modelos.data),
    publicada:
      publicada === undefined
        ? null
        : { numero: publicada.numero, vigenteDesde: publicada.vigente_desde, itens: itensPublicados },
    rascunho: itensDoRascunho,
  });
}

export function criarLeitorDoCalendarioSanitario(dependencias: Dependencias) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDoCalendarioSanitarioDaTelaDePlanos>> => {
    const ano = await anoDoProximoPlano(dependencias, fazendaId);
    if (ano === undefined) return falha(FALHA_NO_SERVIDOR);
    const lido = await lerDoBanco(dependencias.cliente, fazendaId, ano);
    const comErro = [
      lido.documento,
      lido.vigentes,
      lido.categoriasVigentes,
      lido.categoriasAnteriores,
      lido.produtos,
      lido.modelos,
    ].find((resposta) => resposta.error !== null);
    if (comErro !== undefined) return falha(falhaDaConsulta(comErro.status));
    if (!lido.categoriasPublicadas.ok) return falha(falhaDaConsulta(lido.categoriasPublicadas.status));
    const conteudo = calendarioDoBanco(ano, lido);
    return conteudo === undefined ? falha(FALHA_NO_SERVIDOR) : sucesso({ origem: 'real', conteudo });
  };
}
