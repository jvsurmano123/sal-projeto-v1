import { falha, paraDiaDaFazenda, sucesso, type Resultado } from '@central/dominio';
import type {
  ContextoDaGravacaoDoCliente,
  GravacaoDoDocumentoDoCliente,
  PedidoDeGravacaoDoCliente,
  ServidorDoDocumentoDoCliente,
} from '../documentoDoCliente.ts';
import { criarLeitorDaFazendaSupabase } from './leitoresDoNucleoSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { geradorDeIdDoServidor } from './ids.ts';
import { relogioDoServidor } from './relogio.ts';
import { paraJson } from '../paraJson.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../resposta.ts';

type Documento = { readonly id: string };
type Rascunho = { readonly id: string; readonly numero: number };
type AlvoDaPublicacao = { readonly documentoId: string; readonly numero: number; readonly autorId: string };
type Cliente = ClienteDoServidor;

function hoje(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(new Date(relogioDoServidor.agora()));
}

async function documentoAtual(
  cliente: Cliente,
  pedido: PedidoDeGravacaoDoCliente,
): Promise<Resultado<Documento, FalhaNaFuncao>> {
  const consulta = cliente.from('documento').select('id').eq('fazenda_id', pedido.fazendaId).eq('tipo', pedido.tipo);
  const comAno = pedido.ano === null ? consulta.is('ano', null) : consulta.eq('ano', pedido.ano);
  const lido = await comAno.order('criado_em', { ascending: false }).limit(1).maybeSingle();
  if (lido.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  if (lido.data !== null) return sucesso({ id: lido.data.id });
  const criado = await cliente
    .from('documento')
    .insert({ id: geradorDeIdDoServidor.gerar(), fazenda_id: pedido.fazendaId, tipo: pedido.tipo, ano: pedido.ano })
    .select('id')
    .single();
  if (criado.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  return sucesso({ id: criado.data.id });
}

async function rascunhoAberto(
  cliente: Cliente,
  pedido: PedidoDeGravacaoDoCliente,
  documentoId: string,
): Promise<Resultado<Rascunho | null, FalhaNaFuncao>> {
  const existente = await cliente
    .from('documento_versao')
    .select('id, numero')
    .eq('documento_id', documentoId)
    .eq('fazenda_id', pedido.fazendaId)
    .neq('estado', 'publicada')
    .maybeSingle();
  if (existente.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  return sucesso(existente.data);
}

async function criarRascunho(
  cliente: Cliente,
  pedido: PedidoDeGravacaoDoCliente,
  documentoId: string,
): Promise<Resultado<number, FalhaNaFuncao>> {
  const ultima = await cliente
    .from('documento_versao')
    .select('numero')
    .eq('documento_id', documentoId)
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (ultima.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  const numero = (ultima.data?.numero ?? 0) + 1;
  const criado = await cliente.from('documento_versao').insert({
    id: geradorDeIdDoServidor.gerar(),
    fazenda_id: pedido.fazendaId,
    documento_id: documentoId,
    numero,
    entrada: paraJson(pedido.entrada),
  });
  if (criado.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  return sucesso(numero);
}

async function garantirRascunho(
  cliente: Cliente,
  pedido: PedidoDeGravacaoDoCliente,
  documentoId: string,
): Promise<Resultado<number, FalhaNaFuncao>> {
  const existente = await rascunhoAberto(cliente, pedido, documentoId);
  if (!existente.ok) return existente;
  if (existente.valor === null) return criarRascunho(cliente, pedido, documentoId);
  const atualizado = await cliente
    .from('documento_versao')
    .update({ entrada: paraJson(pedido.entrada) })
    .eq('id', existente.valor.id);
  if (atualizado.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  return sucesso(existente.valor.numero);
}

async function publicarVersao(
  cliente: Cliente,
  pedido: PedidoDeGravacaoDoCliente,
  alvo: AlvoDaPublicacao,
): Promise<Resultado<string, FalhaNaFuncao>> {
  const publicado = await cliente
    .from('documento_versao')
    .update({
      estado: 'publicada',
      vigente_desde: hoje(),
      publicado_por: alvo.autorId,
      publicado_em: new Date(relogioDoServidor.agora()).toISOString(),
      padrao_versoes: {},
      regra_versao: '1.0.0',
      entrada: paraJson(pedido.entrada),
    })
    .eq('documento_id', alvo.documentoId)
    .eq('fazenda_id', pedido.fazendaId)
    .eq('numero', alvo.numero)
    .select('id')
    .single();
  if (publicado.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  return sucesso(publicado.data.id);
}

async function marcarDocumentoPublicado(
  cliente: Cliente,
  documentoId: string,
  versaoId: string,
): Promise<Resultado<void, FalhaNaFuncao>> {
  const documento = await cliente
    .from('documento')
    .update({ estado: 'publicado', versao_publicada_id: versaoId })
    .eq('id', documentoId);
  return documento.error === null
    ? sucesso(undefined)
    : falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
}

async function publicarDireto(
  cliente: Cliente,
  pedido: PedidoDeGravacaoDoCliente,
  alvo: AlvoDaPublicacao,
): Promise<Resultado<GravacaoDoDocumentoDoCliente, FalhaNaFuncao>> {
  const versao = await publicarVersao(cliente, pedido, alvo);
  if (!versao.ok) return versao;
  const documento = await marcarDocumentoPublicado(cliente, alvo.documentoId, versao.valor);
  if (!documento.ok) return documento;
  return sucesso({ versao: alvo.numero, publicada: true });
}

async function gravarDocumentoDireto(
  cliente: Cliente,
  pedido: PedidoDeGravacaoDoCliente,
  { autorId }: ContextoDaGravacaoDoCliente,
): Promise<Resultado<GravacaoDoDocumentoDoCliente, FalhaNaFuncao>> {
  const documento = await documentoAtual(cliente, pedido);
  if (!documento.ok) return documento;
  const numero = await garantirRascunho(cliente, pedido, documento.valor.id);
  if (!numero.ok) return numero;
  if (pedido.acao === 'rascunho') return sucesso({ versao: numero.valor, publicada: false });
  return publicarDireto(cliente, pedido, { documentoId: documento.valor.id, numero: numero.valor, autorId });
}

async function versaoVigente(cliente: Cliente, fazendaId: string, ano: number): Promise<number> {
  const documento = await cliente
    .from('documento')
    .select('id')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'projecao_rebanho')
    .eq('ano', ano)
    .maybeSingle();
  if (documento.error !== null || documento.data === null) return 0;
  const versao = await cliente
    .from('documento_versao')
    .select('numero')
    .eq('documento_id', documento.data.id)
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
  return versao.error === null && versao.data !== null ? versao.data.numero : 0;
}

async function gravarProjecao(
  cliente: Cliente,
  pedido: PedidoDeGravacaoDoCliente,
  { autorId, fuso }: ContextoDaGravacaoDoCliente,
): Promise<Resultado<GravacaoDoDocumentoDoCliente, FalhaNaFuncao>> {
  if (pedido.ano === null) return falha(falhaNaFuncao('entrada_invalida', { codigo: 'entrada_invalida' }));
  const salvo = await cliente.rpc('salvar_rascunho_do_cliente', {
    p_fazenda_id: pedido.fazendaId,
    p_tipo: pedido.tipo,
    p_entrada: paraJson(pedido.entrada),
    p_autor_id: autorId,
    p_ano: pedido.ano,
    ...(pedido.acao === 'rascunho' && pedido.revisao !== undefined ? { p_revisao_esperada: pedido.revisao } : {}),
  });
  if (salvo.error !== null) return falha(falhaNaFuncao('conflito_de_versao', { codigo: 'falha_ao_salvar' }));
  if (pedido.acao === 'rascunho') return sucesso({ versao: salvo.data, publicada: false });
  const publicado = await cliente.rpc('publicar_documento_do_cliente', {
    p_fazenda_id: pedido.fazendaId,
    p_tipo: pedido.tipo,
    p_entrada: paraJson(pedido.entrada),
    p_autor_id: autorId,
    p_ano: pedido.ano,
    p_vigente_desde: paraDiaDaFazenda(relogioDoServidor.agora(), fuso),
    p_revisao_esperada: salvo.data,
  });
  if (publicado.error !== null) return falha(falhaNaFuncao('conflito_de_versao', { codigo: 'falha_ao_publicar' }));
  return sucesso({ versao: await versaoVigente(cliente, pedido.fazendaId, pedido.ano), publicada: true });
}

export function criarServidorDoDocumentoDoCliente(cliente: ClienteDoServidor): ServidorDoDocumentoDoCliente {
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    lerFazenda: criarLeitorDaFazendaSupabase(cliente),
    gravar: (pedido, contexto) =>
      pedido.tipo === 'projecao_rebanho'
        ? gravarProjecao(cliente, pedido, contexto)
        : gravarDocumentoDireto(cliente, pedido, contexto),
  };
}
