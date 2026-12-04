import type { Relogio } from '@central/aplicacao';
import { z } from 'zod';
import { autorizar, falha, paraDiaDaFazenda, sucesso, type Resultado } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../_compartilhado/resposta.ts';
import { paraJson } from '../_compartilhado/paraJson.ts';
import { abrirPedidoNaFazenda, type ServidorDosDocumentosDoNucleo } from '../_compartilhado/documentosDoNucleo.ts';
import { comporDocumentosDoCliente } from '../_compartilhado/composicao.ts';

const esquema = z.object({
  acao: z.enum(['salvar', 'publicar']),
  tipo: z.literal('projecao_rebanho'),
  fazendaId: z.uuid(),
  ano: z.number().int().min(2000).max(2100),
  revisao: z.number().int().min(0).optional(),
  conteudo: z.record(z.string(), z.unknown()),
});

type Entrada = z.infer<typeof esquema>;
type Saida = { readonly revisao: number } | { readonly versao: number };
type Contexto = {
  readonly cliente: ReturnType<typeof comporDocumentosDoCliente>['cliente'];
  readonly servidor: ServidorDosDocumentosDoNucleo;
  readonly relogio: Relogio;
  readonly autorId: string;
};

async function versaoVigente(
  cliente: ReturnType<typeof comporDocumentosDoCliente>['cliente'],
  fazendaId: string,
  ano: number,
): Promise<number> {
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

async function salvarRascunho(
  entrada: Entrada,
  { cliente, autorId }: Contexto,
): Promise<Resultado<number, FalhaNaFuncao>> {
  const salvo = await cliente.rpc('salvar_rascunho_do_cliente', {
    p_fazenda_id: entrada.fazendaId,
    p_tipo: entrada.tipo,
    p_entrada: paraJson(entrada.conteudo),
    p_autor_id: autorId,
    p_ano: entrada.ano,
    ...(entrada.acao === 'salvar' && entrada.revisao !== undefined ? { p_revisao_esperada: entrada.revisao } : {}),
  });
  return salvo.error === null
    ? sucesso(salvo.data)
    : falha(falhaNaFuncao('conflito_de_versao', { codigo: 'falha_ao_salvar' }));
}

async function publicarRascunho({
  entrada,
  contexto,
  revisao,
  fuso,
}: {
  readonly entrada: Entrada;
  readonly contexto: Contexto;
  readonly revisao: number;
  readonly fuso: Parameters<typeof paraDiaDaFazenda>[1];
}): Promise<Resultado<number, FalhaNaFuncao>> {
  const { cliente, autorId } = contexto;
  const publicado = await cliente.rpc('publicar_documento_do_cliente', {
    p_fazenda_id: entrada.fazendaId,
    p_tipo: entrada.tipo,
    p_entrada: paraJson(entrada.conteudo),
    p_autor_id: autorId,
    p_ano: entrada.ano,
    p_vigente_desde: paraDiaDaFazenda(contexto.relogio.agora(), fuso),
    p_revisao_esperada: revisao,
  });
  if (publicado.error !== null) return falha(falhaNaFuncao('conflito_de_versao', { codigo: 'falha_ao_publicar' }));
  return sucesso(await versaoVigente(cliente, entrada.fazendaId, entrada.ano));
}

async function executar(entrada: Entrada, contexto: Contexto): Promise<Resultado<Saida, FalhaNaFuncao>> {
  const pedido = await abrirPedidoNaFazenda(contexto.servidor, contexto.autorId, entrada.fazendaId);
  if (!pedido.ok) return pedido;
  const acao = entrada.acao === 'publicar' ? { tipo: 'publicar_pan' as const } : { tipo: 'editar_pan' as const };
  const autorizado = autorizar(pedido.valor.autor, acao, pedido.valor.fazenda);
  if (!autorizado.ok) return falha(falhaDoCasoDeUso(autorizado.erro));
  const salvo = await salvarRascunho(entrada, contexto);
  if (!salvo.ok) return salvo;
  if (entrada.acao === 'salvar') return sucesso({ revisao: salvo.valor });
  const versao = await publicarRascunho({ entrada, contexto, revisao: salvo.valor, fuso: pedido.valor.fazenda.fuso });
  return versao.ok ? sucesso({ versao: versao.valor }) : versao;
}

export function definirGuardarDocumentoDoCliente(): DefinicaoDaFuncao<Entrada, Saida> {
  const { cliente, servidor, relogio } = comporDocumentosDoCliente();
  const contexto: Contexto = { cliente, servidor, relogio, autorId: '' };
  return {
    nome: 'guardar-documento-do-cliente',
    entrada: esquema,
    executar: (entrada, { usuario }) => executar(entrada, { ...contexto, autorId: usuario.id }),
  };
}
