import type {
  ErroDaGravacaoDaFormula,
  FormulaGravada,
  FormulaLida,
  RepositorioDasFormulas,
  RequisicaoDeFormula,
  RequisicaoDeVersao,
} from '@central/aplicacao';
import type { Database } from '@central/contratos';
import { paraJson } from '../paraJson.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import {
  COLUNAS_DA_FORMULA,
  formulaDaLida,
  linhaDaFormula,
  linhasDaResposta,
  lotesPorSuplemento,
  respostaDaGravacao,
  suplementosComPanPublicado,
} from './linhasDaFormulaSupabase.ts';

type ResultadoDaGravacao =
  | { readonly ok: true; readonly valor: FormulaGravada }
  | { readonly ok: false; readonly erro: ErroDaGravacaoDaFormula };

type LeituraDasFormulas = Awaited<ReturnType<RepositorioDasFormulas['ler']>>;

type RequisicaoDeLotes = Parameters<RepositorioDasFormulas['escolherLotes']>[0];

type RequisicaoDeExclusao = Parameters<RepositorioDasFormulas['excluir']>[0];

type ParametrosDaGravacao = Database['central']['Functions']['gravar_formula']['Args'];

type Gravador = (parametros: ParametrosDaGravacao) => Promise<ResultadoDaGravacao>;

function erroDaRegraDoBanco(mensagem: string): ErroDaGravacaoDaFormula {
  if (mensagem.includes('PAN publicado')) return { codigo: 'suplemento_usado_em_pan_publicado' };
  if (mensagem.includes('tipo do insumo')) return { codigo: 'insumo_fora_da_formula' };
  return { codigo: 'falha_no_servidor' };
}

function erroDoCodigo(codigo: string | undefined, mensagem: string): ErroDaGravacaoDaFormula {
  if (codigo === '42501') return { codigo: 'sem_permissao' };
  if (codigo === '40001') return { codigo: 'versao_fora_de_ordem', esperada: 0 };
  if (codigo === '23514') return erroDaRegraDoBanco(mensagem);
  if (codigo === '02000' || codigo === 'P0002') return { codigo: 'suplemento_nao_encontrado', suplementoId: '' };
  return { codigo: 'falha_no_servidor' };
}

function criarGravador(cliente: ClienteDoServidor): Gravador {
  return async (parametros) => {
    const resposta = await cliente.rpc('gravar_formula', parametros);
    if (resposta.error !== null) return { ok: false, erro: erroDoCodigo(resposta.error.code, resposta.error.message) };
    const lida = respostaDaGravacao.safeParse(resposta.data);
    return lida.success
      ? { ok: true, valor: { suplementoId: lida.data.suplemento_id, versao: lida.data.versao } }
      : { ok: false, erro: { codigo: 'falha_no_servidor' } };
  };
}

async function lerPanPublicado(cliente: ClienteDoServidor, fazendaId: string): Promise<ReadonlySet<string>> {
  const resposta = await cliente
    .from('pan_suplemento')
    .select('suplemento_id, documento_versao (estado)')
    .eq('fazenda_id', fazendaId);
  return resposta.error === null ? suplementosComPanPublicado(resposta.data) : new Set<string>();
}

async function lerLotes(
  cliente: ClienteDoServidor,
  fazendaId: string,
): Promise<ReadonlyMap<string, ReadonlyArray<string>>> {
  const resposta = await cliente
    .from('lote_cocho')
    .select('suplemento_id, lote (id)')
    .eq('fazenda_id', fazendaId)
    .eq('ativo', true);
  return resposta.error === null ? lotesPorSuplemento(resposta.data) : new Map<string, ReadonlyArray<string>>();
}

async function lerFormulas(cliente: ClienteDoServidor, fazendaId: string): Promise<LeituraDasFormulas> {
  const [formulas, publicados, lotes] = await Promise.all([
    cliente.from('formula').select(COLUNAS_DA_FORMULA).eq('fazenda_id', fazendaId),
    lerPanPublicado(cliente, fazendaId),
    lerLotes(cliente, fazendaId),
  ]);
  if (formulas.error !== null) return { ok: false, erro: falhaDoSupabase(formulas.status) };
  const valor: FormulaLida[] = [];
  for (const bruta of linhasDaResposta(formulas.data)) {
    const linha = linhaDaFormula.safeParse(bruta);
    if (!linha.success) continue;
    const lida = formulaDaLida(
      linha.data,
      lotes.get(linha.data.suplemento_id) ?? [],
      publicados.has(linha.data.suplemento_id) ? 'sim' : 'nao',
    );
    if (lida !== undefined) valor.push(lida);
  }
  return { ok: true, valor };
}

function operacaoDeCriacao(
  gravar: Gravador,
  autorId: string,
  requisicao: RequisicaoDeFormula,
): Promise<ResultadoDaGravacao> {
  return gravar({
    p_fazenda_id: requisicao.fazendaId,
    p_acao: 'criar',
    p_autor_id: autorId,
    p_suplemento: {
      nome: requisicao.suplemento.nome,
      tipo: requisicao.suplemento.tipo,
      consumoReferenciaGramas: requisicao.suplemento.consumoReferenciaGramas,
    },
    p_ingredientes: paraJson(requisicao.ingredientes),
    p_lotes: [...requisicao.lotes],
    p_versao_esperada: 1,
    p_motivo: 'manual',
  });
}

function operacaoDeVersao(
  gravar: Gravador,
  autorId: string,
  requisicao: RequisicaoDeVersao,
): Promise<ResultadoDaGravacao> {
  return gravar({
    p_fazenda_id: requisicao.fazendaId,
    p_acao: 'versao',
    p_autor_id: autorId,
    p_suplemento: null,
    p_ingredientes: paraJson(requisicao.ingredientes),
    p_lotes: [],
    p_suplemento_id: requisicao.suplementoId,
    p_versao_esperada: requisicao.versaoEsperada,
    p_motivo: requisicao.motivo,
  });
}

function operacaoDeLotes(
  gravar: Gravador,
  autorId: string,
  requisicao: RequisicaoDeLotes,
): Promise<ResultadoDaGravacao> {
  return gravar({
    p_fazenda_id: requisicao.fazendaId,
    p_acao: 'lotes',
    p_autor_id: autorId,
    p_suplemento: null,
    p_ingredientes: [],
    p_lotes: [...requisicao.lotes],
    p_suplemento_id: requisicao.suplementoId,
  });
}

function operacaoDeExclusao(
  gravar: Gravador,
  autorId: string,
  requisicao: RequisicaoDeExclusao,
): Promise<{ readonly ok: true } | { readonly ok: false; readonly erro: ErroDaGravacaoDaFormula }> {
  const resultado = gravar({
    p_fazenda_id: requisicao.fazendaId,
    p_acao: 'excluir',
    p_autor_id: autorId,
    p_suplemento: null,
    p_ingredientes: [],
    p_lotes: [],
    p_suplemento_id: requisicao.suplementoId,
  });
  return resultado.then((gravado) => (gravado.ok ? { ok: true } : gravado));
}

export function criarRepositorioDasFormulasSupabase(
  cliente: ClienteDoServidor,
  autorId: string,
): RepositorioDasFormulas {
  const gravar = criarGravador(cliente);
  return {
    ler: (fazendaId) => lerFormulas(cliente, fazendaId),
    criar: (requisicao) => operacaoDeCriacao(gravar, autorId, requisicao),
    salvarVersao: (requisicao) => operacaoDeVersao(gravar, autorId, requisicao),
    escolherLotes: (requisicao) => operacaoDeLotes(gravar, autorId, requisicao),
    excluir: (requisicao) => operacaoDeExclusao(gravar, autorId, requisicao),
  };
}
