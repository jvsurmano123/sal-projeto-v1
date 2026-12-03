import type { EnvioDoPadrao, FalhaDoPedidoDoPadrao, Leitura, PadroesDocumentaisNaCentral } from '@central/aplicacao';
import {
  esquemaDaRespostaDoPadraoDocumental,
  esquemaDeRespostaDaFuncao,
  esquemaDoConteudoDoPadraoDocumental,
} from '@central/contratos';
import {
  criarDiaDaFazenda,
  falha,
  sucesso,
  VERSAO_REGRA_DOS_PADROES_DOCUMENTAIS,
  type ConteudoDoPadraoDocumental,
  type DocumentoDoPadraoDocumental,
  type Resultado,
  type TipoDePadraoDocumental,
  type VersaoPublicada,
} from '@central/dominio';
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

const FUNCAO = 'gerir-padrao-documental';
const FUSO_DA_MAXIMA = 'America/Cuiaba';
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaRespostaDoPadraoDocumental);
const SEM_PERMISSAO = new Set(['acao_fora_do_papel_na_equipe', 'nao_autenticado', 'segundo_fator_exigido']);
const DEFEITO = new Set(['defeito_interno', 'falha_no_servidor']);

export type LinhaDaVersaoDocumental = {
  readonly numero: number;
  readonly vigente_desde: string | null;
  readonly padrao_documento: ReadonlyArray<{ readonly conteudo: unknown }>;
};

export type LinhaDoRascunhoDocumental = { readonly conteudo: unknown; readonly baseado_na: number | null };

type ForaDoFormato = { readonly codigo: 'falha_no_servidor' };

function conteudoDoTipo(tipo: TipoDePadraoDocumental, bruto: unknown): ConteudoDoPadraoDocumental | null {
  const lido = esquemaDoConteudoDoPadraoDocumental.safeParse(bruto);
  return lido.success && lido.data.tipo === tipo ? lido.data : null;
}

function versaoDaLinha(
  tipo: TipoDePadraoDocumental,
  linha: LinhaDaVersaoDocumental,
): VersaoPublicada<ConteudoDoPadraoDocumental> | null {
  const vigenteDesde = criarDiaDaFazenda(linha.vigente_desde ?? '');
  const conteudo = conteudoDoTipo(tipo, linha.padrao_documento[0]?.conteudo);
  if (!vigenteDesde.ok || conteudo === null) return null;
  const versoesUsadas = { padroes: [], regra: VERSAO_REGRA_DOS_PADROES_DOCUMENTAIS };
  return { numero: linha.numero, vigenteDesde: vigenteDesde.valor, versoesUsadas, conteudo };
}

type RascunhoLido = DocumentoDoPadraoDocumental['rascunho'];

function rascunhoDaLinha(
  tipo: TipoDePadraoDocumental,
  linha: LinhaDoRascunhoDocumental | null,
): Resultado<RascunhoLido, ForaDoFormato> {
  if (linha === null || linha.conteudo === null) return sucesso(null);
  const conteudo = conteudoDoTipo(tipo, linha.conteudo);
  if (conteudo === null) return falha({ codigo: 'falha_no_servidor' });
  return sucesso({ conteudo, baseadoNa: linha.baseado_na });
}

export function documentoDasLinhas(
  tipo: TipoDePadraoDocumental,
  linhas: ReadonlyArray<LinhaDaVersaoDocumental>,
  linhaDoRascunho: LinhaDoRascunhoDocumental | null,
): Resultado<DocumentoDoPadraoDocumental | null, ForaDoFormato> {
  const versoes = linhas.map((linha) => versaoDaLinha(tipo, linha));
  const validas = versoes.filter((versao) => versao !== null);
  const rascunho = rascunhoDaLinha(tipo, linhaDoRascunho);
  if (validas.length !== versoes.length || !rascunho.ok) return falha({ codigo: 'falha_no_servidor' });
  if (validas.length === 0 && rascunho.valor === null) return sucesso(null);
  return sucesso({ versoes: validas, rascunho: rascunho.valor });
}

async function ler(
  cliente: ClienteSupabase,
  tipo: TipoDePadraoDocumental,
): Leitura<DocumentoDoPadraoDocumental | null> {
  const [versoes, rascunho] = await Promise.all([
    cliente
      .from('padrao_versao')
      .select('numero, vigente_desde, padrao_documento (conteudo)')
      .eq('tipo', tipo)
      .eq('estado', 'publicada')
      .order('numero'),
    cliente.from('padrao_rascunho').select('conteudo, baseado_na').eq('tipo', tipo).maybeSingle(),
  ]);
  if (versoes.error !== null) return falha(falhaDaConsulta(versoes.status));
  if (rascunho.error !== null) return falha(falhaDaConsulta(rascunho.status));
  return documentoDasLinhas(tipo, versoes.data, rascunho.data);
}

export function falhaDoCodigoDoPadrao(codigo: string | undefined): FalhaDoPedidoDoPadrao {
  if (codigo === undefined || DEFEITO.has(codigo)) return { codigo: 'falha_no_servidor' };
  if (SEM_PERMISSAO.has(codigo)) return { codigo: 'sem_permissao' };
  return { codigo: 'recusado', motivo: codigo };
}

async function falhaDaChamada(erro: unknown): Promise<FalhaDoPedidoDoPadrao> {
  if (erro instanceof FunctionsFetchError) return { codigo: 'sem_conexao' };
  if (!(erro instanceof FunctionsHttpError) || !(erro.context instanceof Response)) {
    return { codigo: 'falha_no_servidor' };
  }
  const lida = esquemaDaResposta.safeParse(await erro.context.json().catch(() => undefined));
  return falhaDoCodigoDoPadrao(lida.success && !lida.data.ok ? lida.data.erros[0]?.codigo : undefined);
}

async function enviar(cliente: ClienteSupabase, corpo: Readonly<Record<string, unknown>>): EnvioDoPadrao {
  const chamada = await cliente.functions.invoke<unknown>(FUNCAO, { body: { ...corpo } });
  const resposta: unknown = chamada.data;
  if (chamada.error !== null) return falha(await falhaDaChamada(chamada.error));
  const lida = esquemaDaResposta.safeParse(resposta);
  return lida.success && lida.data.ok ? sucesso(null) : falha({ codigo: 'falha_no_servidor' });
}

export function criarPadroesDocumentaisSupabase(cliente: ClienteSupabase): PadroesDocumentaisNaCentral {
  return {
    lerPadraoDocumental: (tipo) => ler(cliente, tipo),
    salvarRascunhoDoPadrao: (conteudo) => enviar(cliente, { acao: 'salvar_rascunho', conteudo }),
    publicarPadraoDocumental: (tipo) => enviar(cliente, { acao: 'publicar', tipo, fuso: FUSO_DA_MAXIMA }),
  };
}
