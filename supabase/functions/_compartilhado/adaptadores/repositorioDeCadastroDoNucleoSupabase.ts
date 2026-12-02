import type {
  ChaveReutilizada,
  FalhaDeConexao,
  LoteParaRevisar,
  PastoDoCadastro,
  RepositorioDeCadastroDoNucleo,
  SituacaoDaRevisaoDeCategoria,
  VedacaoSobreposta,
} from '@central/aplicacao';
import { esquemaDoPayloadDaMudancaDeCategoria } from '@central/contratos';
import {
  CATEGORIAS_ANIMAIS,
  criarFracao,
  criarHectares,
  ErroInterno,
  falha,
  paraInstante,
  sucesso,
  type AjusteLocalDoPasto,
  type CategoriaDoLote,
} from '@central/dominio';
import type { LeitorDaCorrecaoPelaChave } from '../cadastroDoNucleo.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

export type ComandoDoCadastro = { readonly chave: string };

type LinhaDoPasto = { readonly id: string; readonly area_oficial_ha: number | null };

type LinhaDoLote = { readonly categoria: string; readonly revisao: string };

const PRODUCAO_EFETIVA_SEM_DESCONTO = 1;

const SITUACOES_DA_REVISAO = ['pendente', 'fechada', 'sem_revisao'] as const;

function instanteDoBanco(gravadoEm: string) {
  return paraInstante(Date.parse(gravadoEm));
}

function pastoDaLinha(linha: LinhaDoPasto | null): PastoDoCadastro | null {
  if (linha === null || linha.area_oficial_ha === null) return null;
  const areaFormada = criarHectares(linha.area_oficial_ha);
  const fracaoDeProducaoEfetiva = criarFracao(PRODUCAO_EFETIVA_SEM_DESCONTO);
  if (!areaFormada.ok || !fracaoDeProducaoEfetiva.ok) throw new ErroInterno(`pasto ${linha.id} com área inválida`);
  return { id: linha.id, areaFormada: areaFormada.valor, fracaoDeProducaoEfetiva: fracaoDeProducaoEfetiva.valor };
}

function ehCategoriaDoLote(codigo: string): codigo is CategoriaDoLote {
  return codigo === 'a_revisar' || CATEGORIAS_ANIMAIS.some((categoria) => categoria === codigo);
}

function ehSituacaoDaRevisao(situacao: string): situacao is SituacaoDaRevisaoDeCategoria {
  return SITUACOES_DA_REVISAO.some((conhecida) => conhecida === situacao);
}

function loteDaLinha(loteId: string, linhas: ReadonlyArray<LinhaDoLote>): LoteParaRevisar | null {
  const [linha] = linhas;
  if (linha === undefined) return null;
  if (!ehCategoriaDoLote(linha.categoria) || !ehSituacaoDaRevisao(linha.revisao)) {
    throw new ErroInterno(`lote ${loteId} com categoria ou revisão desconhecida`);
  }
  return { id: loteId, categoria: linha.categoria, revisaoDaImportacao: linha.revisao };
}

function lerPasto(cliente: ClienteDoServidor): RepositorioDeCadastroDoNucleo['lerPasto'] {
  return async (fazendaId, pastoId) => {
    const { data, error, status } = await cliente
      .from('pasto')
      .select('id, area_oficial_ha')
      .eq('fazenda_id', fazendaId)
      .eq('id', pastoId)
      .eq('ativo', true)
      .maybeSingle();
    return error === null ? sucesso(pastoDaLinha(data)) : falha(falhaDoSupabase(status));
  };
}

function lerLoteParaRevisar(cliente: ClienteDoServidor): RepositorioDeCadastroDoNucleo['lerLoteParaRevisar'] {
  return async (fazendaId, loteId) => {
    const { data, error, status } = await cliente.rpc('ler_lote_para_revisar', {
      p_fazenda_id: fazendaId,
      p_lote_id: loteId,
    });
    return error === null ? sucesso(loteDaLinha(loteId, data)) : falha(falhaDoSupabase(status));
  };
}

const CHAVE_JA_USADA_COM_OUTRO_CONTEUDO = '23505';
const VEDACAO_SOBREPOSTA_NO_BANCO = '23P01';

function falhaDaGravacao(codigoDoBanco: string, status: number): FalhaDeConexao | ChaveReutilizada {
  return codigoDoBanco === CHAVE_JA_USADA_COM_OUTRO_CONTEUDO
    ? { codigo: 'chave_reutilizada' }
    : falhaDoSupabase(status);
}

function falhaDaGravacaoDaVedacao(
  codigoDoBanco: string,
  status: number,
  pastoId: string,
): FalhaDeConexao | ChaveReutilizada | VedacaoSobreposta {
  if (codigoDoBanco === VEDACAO_SOBREPOSTA_NO_BANCO) return { codigo: 'vedacao_sobreposta', pastoId };
  return falhaDaGravacao(codigoDoBanco, status);
}

function ajusteParaOBanco(ajuste: AjusteLocalDoPasto | null) {
  if (ajuste === null) return {};
  const { producaoPotencial, diferimento, ofertaDeForragemNasAguas, ofertaDeForragemNaSeca } = ajuste.valores;
  return {
    p_justificativa: ajuste.justificativa,
    ...(producaoPotencial === undefined ? {} : { p_producao_potencial_kg_ms_ha: producaoPotencial }),
    ...(diferimento === undefined ? {} : { p_diferimento_kg_ms_ha: diferimento }),
    ...(ofertaDeForragemNasAguas === undefined ? {} : { p_oferta_forragem_aguas: ofertaDeForragemNasAguas }),
    ...(ofertaDeForragemNaSeca === undefined ? {} : { p_oferta_forragem_seca: ofertaDeForragemNaSeca }),
  };
}

function guardarParametrosDoPasto(
  cliente: ClienteDoServidor,
  { chave }: ComandoDoCadastro,
): RepositorioDeCadastroDoNucleo['guardarParametrosDoPasto'] {
  return async (parametros) => {
    const { data, error, status } = await cliente.rpc('guardar_parametros_do_pasto', {
      p_chave: chave,
      p_fazenda_id: parametros.fazendaId,
      p_pasto_id: parametros.pastoId,
      p_forrageira_codigo: parametros.forrageiraId,
      p_aee_fracao: parametros.fracaoDaAreaEfetiva,
      p_autor_id: parametros.autorId,
      ...ajusteParaOBanco(parametros.ajuste),
    });
    if (error !== null) return falha(falhaDaGravacao(error.code, status));
    return sucesso({ ...parametros, ajustadoEm: instanteDoBanco(data) });
  };
}

function guardarVedacao(
  cliente: ClienteDoServidor,
  { chave }: ComandoDoCadastro,
): RepositorioDeCadastroDoNucleo['guardarVedacao'] {
  return async (vedacao) => {
    const { data, error, status } = await cliente.rpc('registrar_vedacao_do_pasto', {
      p_chave: chave,
      p_fazenda_id: vedacao.fazendaId,
      p_pasto_id: vedacao.pastoId,
      p_inicio: vedacao.vedacao.inicio,
      p_fim: vedacao.vedacao.fim,
      p_motivo: vedacao.motivo,
      p_autor_id: vedacao.autorId,
      p_registrada_em: new Date(vedacao.registradaEm).toISOString(),
    });
    if (error !== null) return falha(falhaDaGravacaoDaVedacao(error.code, status, vedacao.pastoId));
    return sucesso({ ...vedacao, registradaEm: instanteDoBanco(data) });
  };
}

function guardarCategoriaRevisada(
  cliente: ClienteDoServidor,
  { chave }: ComandoDoCadastro,
): RepositorioDeCadastroDoNucleo['guardarCategoriaRevisada'] {
  return async (revisada) => {
    const { data, error, status } = await cliente.rpc('corrigir_categoria_do_lote_importado', {
      p_chave: chave,
      p_fazenda_id: revisada.fazendaId,
      p_lote_id: revisada.loteId,
      p_categoria_codigo: revisada.categoria,
      p_revisor_id: revisada.revisorId,
      p_revisada_em: new Date(revisada.revisadaEm).toISOString(),
    });
    if (error !== null) return falha(falhaDaGravacao(error.code, status));
    return sucesso({ ...revisada, revisadaEm: instanteDoBanco(data) });
  };
}

export function criarRepositorioDeCadastroDoNucleoSupabase(
  cliente: ClienteDoServidor,
  comando: ComandoDoCadastro,
): RepositorioDeCadastroDoNucleo {
  return {
    lerPasto: lerPasto(cliente),
    guardarParametrosDoPasto: guardarParametrosDoPasto(cliente, comando),
    guardarVedacao: guardarVedacao(cliente, comando),
    lerLoteParaRevisar: lerLoteParaRevisar(cliente),
    guardarCategoriaRevisada: guardarCategoriaRevisada(cliente, comando),
  };
}

type LinhaDoEvento = {
  readonly fazenda_id: string;
  readonly autor_id: string;
  readonly registrado_em: string;
  readonly payload: unknown;
};

function correcaoDoEvento(linha: LinhaDoEvento | null) {
  if (linha === null) return null;
  const payload = esquemaDoPayloadDaMudancaDeCategoria.safeParse(linha.payload);
  if (!payload.success) throw new ErroInterno('evento de mudança de categoria fora do formato');
  return {
    fazendaId: linha.fazenda_id,
    loteId: payload.data.lote_id,
    categoria: payload.data.categoria,
    revisorId: linha.autor_id,
    revisadaEm: instanteDoBanco(linha.registrado_em),
  };
}

export function criarLeitorDaCorrecaoPelaChaveSupabase(cliente: ClienteDoServidor): LeitorDaCorrecaoPelaChave {
  return async (chave) => {
    const { data, error, status } = await cliente
      .from('evento')
      .select('fazenda_id, autor_id, registrado_em, payload')
      .eq('id', chave)
      .eq('tipo', 'mudanca_categoria')
      .maybeSingle();
    return error === null ? sucesso(correcaoDoEvento(data)) : falha(falhaDoSupabase(status));
  };
}
