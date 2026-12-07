import { autorizar, type AcaoNaFazenda } from '@central/dominio';
import type { GeradorDeId } from '@central/aplicacao';
import type { TipoDoDocumentoDoNucleo } from '@central/contratos';
import { z } from 'zod';
import { criarClienteDoServidor } from '../_compartilhado/adaptadores/clienteDoServidor.ts';
import { lerAmbienteDoServidor } from '../_compartilhado/adaptadores/ambiente.ts';
import { criarLeitorDoUsuarioSupabase } from '../_compartilhado/adaptadores/leitorDoUsuarioSupabase.ts';
import { relogioDoServidor } from '../_compartilhado/adaptadores/relogio.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';
import { falha, sucesso } from '@central/dominio';

const TIPOS = ['carga_suporte', 'planejamento_alimentar', 'pan', 'calendario_sanitario', 'tratos'] as const;

const esquemaDoPedido = z.strictObject({
  fazendaId: z.uuid(),
  tipo: z.enum(TIPOS),
  ano: z.number().int().min(2000).max(2100).nullable(),
  versao: z.number().int().min(1),
  acao: z.enum(['solicitar', 'aprovar', 'devolver']),
  comentario: z.string().max(4000).nullable(),
});

export type PedidoDaAprovacao = z.infer<typeof esquemaDoPedido>;

export type AprovacaoGravada = {
  readonly id: string;
  readonly situacao: 'pendente' | 'aprovada' | 'devolvida';
  readonly decididoPor: string | null;
  readonly decididoEm: string | null;
};

const ACAO_DE_PUBLICAR: Readonly<Record<TipoDoDocumentoDoNucleo, AcaoNaFazenda>> = {
  carga_suporte: { tipo: 'publicar_lotacao' },
  planejamento_alimentar: { tipo: 'publicar_planejamento_forrageiro' },
  pan: { tipo: 'publicar_pan' },
  calendario_sanitario: { tipo: 'publicar_calendario_sanitario' },
  tratos: { tipo: 'publicar_tratos' },
};

type LinhaDaVersao = { readonly id: string; readonly numero: number; readonly estado: string };
type LinhaDaAprovacao = {
  readonly id: string;
  readonly situacao: string;
  readonly decidido_por: string | null;
  readonly decidido_em: string | null;
};

type Cliente = ReturnType<typeof criarClienteDoServidor>;
type DocumentoLocalizado = { readonly id: string; readonly requerAprovacao: boolean };

async function localizarDocumento(cliente: Cliente, pedido: PedidoDaAprovacao) {
  const consulta = cliente
    .from('documento')
    .select('id, requer_aprovacao')
    .eq('fazenda_id', pedido.fazendaId)
    .eq('tipo', pedido.tipo);
  const comAno = pedido.tipo === 'carga_suporte' ? consulta.is('ano', null) : consulta.eq('ano', pedido.ano ?? 0);
  const lido = await comAno.order('criado_em', { ascending: false }).limit(1).maybeSingle();
  if (lido.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  if (lido.data === null) return falha(falhaNaFuncao('regra', { codigo: 'documento_inexistente' }));
  return sucesso<DocumentoLocalizado>({ id: lido.data.id, requerAprovacao: lido.data.requer_aprovacao });
}

async function localizarVersao(cliente: Cliente, pedido: PedidoDaAprovacao, documentoId: string) {
  const lida = await cliente
    .from('documento_versao')
    .select('id, numero, estado')
    .eq('documento_id', documentoId)
    .eq('fazenda_id', pedido.fazendaId)
    .eq('numero', pedido.versao)
    .maybeSingle();
  if (lida.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  if (lida.data === null) return falha(falhaNaFuncao('regra', { codigo: 'versao_inexistente' }));
  return sucesso<LinhaDaVersao>(lida.data);
}

async function recusaDePermissao(cliente: Cliente, usuarioId: string, pedido: PedidoDaAprovacao) {
  const autor = await criarLeitorDoUsuarioSupabase(cliente)(usuarioId);
  const acao = pedido.acao === 'solicitar' ? ACAO_DE_PUBLICAR[pedido.tipo] : { tipo: 'aprovar' as const };
  const permitido = autorizar(autor, acao, { id: pedido.fazendaId });
  return permitido.ok ? undefined : falhaNaFuncao('sem_permissao', { codigo: permitido.erro.codigo });
}

export function definirAprovarDocumento(
  geradorDeId: GeradorDeId,
): DefinicaoDaFuncao<PedidoDaAprovacao, AprovacaoGravada> {
  return {
    nome: 'aprovar-documento',
    entrada: esquemaDoPedido,
    executar: async (pedido, { usuario }) => {
      const cliente = criarClienteDoServidor(lerAmbienteDoServidor());
      const documento = await localizarDocumento(cliente, pedido);
      if (!documento.ok) return documento;
      const versao = await localizarVersao(cliente, pedido, documento.valor.id);
      if (!versao.ok) return versao;
      const recusa = await recusaDePermissao(cliente, usuario.id, pedido);
      if (recusa !== undefined) return falha(recusa);
      if (pedido.acao === 'solicitar') {
        await cliente.from('documento').update({ requer_aprovacao: true }).eq('id', documento.valor.id);
        return solicitar({ cliente, pedido, solicitanteId: usuario.id, versao: versao.valor, geradorDeId });
      }
      return decidir({
        cliente,
        pedido,
        decididoPor: usuario.id,
        documentoId: documento.valor.id,
        versao: versao.valor,
      });
    },
  };
}

type ContextoDaSolicitacao = {
  readonly cliente: Cliente;
  readonly pedido: PedidoDaAprovacao;
  readonly solicitanteId: string;
  readonly versao: LinhaDaVersao;
  readonly geradorDeId: GeradorDeId;
};

type ContextoDaDecisao = {
  readonly cliente: Cliente;
  readonly pedido: PedidoDaAprovacao;
  readonly decididoPor: string;
  readonly documentoId: string;
  readonly versao: LinhaDaVersao;
};

async function lerAprovacaoPendente(cliente: Cliente, versaoId: string, fazendaId: string) {
  const pendente = await cliente
    .from('aprovacao_do_documento')
    .select('id, situacao, decidido_por, decidido_em')
    .eq('documento_versao_id', versaoId)
    .eq('fazenda_id', fazendaId)
    .eq('situacao', 'pendente')
    .maybeSingle();
  if (pendente.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  return sucesso(pendente.data);
}

async function solicitar({ cliente, pedido, solicitanteId, versao, geradorDeId }: ContextoDaSolicitacao) {
  const pendente = await lerAprovacaoPendente(cliente, versao.id, pedido.fazendaId);
  if (!pendente.ok) return pendente;
  if (pendente.valor !== null) return sucesso(daLinha(pendente.valor));
  const criada = await cliente
    .from('aprovacao_do_documento')
    .insert({
      id: geradorDeId.gerar(),
      fazenda_id: pedido.fazendaId,
      documento_versao_id: versao.id,
      solicitante_id: solicitanteId,
      situacao: 'pendente',
      comentario_solicitante: pedido.comentario,
    })
    .select('id, situacao, decidido_por, decidido_em')
    .single();
  if (criada.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  return sucesso(daLinha(criada.data));
}

async function decidir({ cliente, pedido, decididoPor, documentoId, versao }: ContextoDaDecisao) {
  const pendente = await lerAprovacaoPendente(cliente, versao.id, pedido.fazendaId);
  if (!pendente.ok) return pendente;
  if (pendente.valor === null) return falha(falhaNaFuncao('regra', { codigo: 'sem_aprovacao_pendente' }));
  const decisao = pedido.acao === 'aprovar' ? 'aprovada' : 'devolvida';
  const decidida = await cliente
    .from('aprovacao_do_documento')
    .update({
      situacao: decisao,
      decidido_por: decididoPor,
      decidido_em: new Date(relogioDoServidor.agora()).toISOString(),
      comentario_decisao: pedido.comentario,
    })
    .eq('id', pendente.valor.id)
    .eq('situacao', 'pendente')
    .select('id, situacao, decidido_por, decidido_em')
    .single();
  if (decidida.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  if (decisao === 'aprovada') {
    await cliente.from('documento').update({ requer_aprovacao: false }).eq('id', documentoId);
  }
  return sucesso(daLinha(decidida.data));
}

function situacaoConhecida(situacao: string): AprovacaoGravada['situacao'] {
  return situacao === 'aprovada' ? 'aprovada' : situacao === 'devolvida' ? 'devolvida' : 'pendente';
}

function daLinha(linha: LinhaDaAprovacao): AprovacaoGravada {
  return {
    id: linha.id,
    situacao: situacaoConhecida(linha.situacao),
    decididoPor: linha.decidido_por,
    decididoEm: linha.decidido_em,
  };
}
