import { autorizar, falha, sucesso, type AcaoNaFazenda, type Resultado } from '@central/dominio';
import { z } from 'zod';
import { criarClienteDoServidor } from '../_compartilhado/adaptadores/clienteDoServidor.ts';
import { lerAmbienteDoServidor } from '../_compartilhado/adaptadores/ambiente.ts';
import { criarLeitorDoUsuarioSupabase } from '../_compartilhado/adaptadores/leitorDoUsuarioSupabase.ts';
import { relogioDoServidor } from '../_compartilhado/adaptadores/relogio.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../_compartilhado/resposta.ts';

const TIPOS = ['plano_tatico', 'metas', 'tabela_precos'] as const;

const esquema = z.strictObject({
  fazendaId: z.uuid(),
  tipo: z.enum(TIPOS),
  ano: z.number().int().min(2000).max(2100).nullable(),
  acao: z.enum(['rascunho', 'publicar']),
  entrada: z.record(z.string(), z.json()),
});

type Pedido = z.infer<typeof esquema>;
type Cliente = ReturnType<typeof criarClienteDoServidor>;
type Documento = { readonly id: string };

const ACAO: Readonly<Record<Pedido['tipo'], { rascunho: AcaoNaFazenda; publicar: AcaoNaFazenda }>> = {
  plano_tatico: { rascunho: { tipo: 'editar_pan' }, publicar: { tipo: 'publicar_pan' } },
  metas: { rascunho: { tipo: 'editar_pan' }, publicar: { tipo: 'publicar_pan' } },
  tabela_precos: {
    rascunho: { tipo: 'completar_preco_da_entrada' },
    publicar: { tipo: 'completar_preco_da_entrada' },
  },
};

function hoje(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(new Date(relogioDoServidor.agora()));
}

async function documentoAtual(cliente: Cliente, pedido: Pedido): Promise<Resultado<Documento, FalhaNaFuncao>> {
  const consulta = cliente.from('documento').select('id').eq('fazenda_id', pedido.fazendaId).eq('tipo', pedido.tipo);
  const comAno = pedido.ano === null ? consulta.is('ano', null) : consulta.eq('ano', pedido.ano);
  const lido = await comAno.order('criado_em', { ascending: false }).limit(1).maybeSingle();
  if (lido.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  if (lido.data !== null) return sucesso({ id: lido.data.id });
  const criado = await cliente
    .from('documento')
    .insert({ id: crypto.randomUUID(), fazenda_id: pedido.fazendaId, tipo: pedido.tipo, ano: pedido.ano })
    .select('id')
    .single();
  if (criado.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  return sucesso({ id: criado.data.id });
}

async function garantirRascunho(cliente: Cliente, pedido: Pedido, documentoId: string): Promise<Resultado<number, FalhaNaFuncao>> {
  const existente = await cliente
    .from('documento_versao')
    .select('id, numero')
    .eq('documento_id', documentoId)
    .eq('fazenda_id', pedido.fazendaId)
    .neq('estado', 'publicada')
    .maybeSingle();
  if (existente.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  if (existente.data !== null) {
    const atualizado = await cliente.from('documento_versao').update({ entrada: pedido.entrada }).eq('id', existente.data.id);
    if (atualizado.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
    return sucesso(existente.data.numero);
  }
  const ultima = await cliente.from('documento_versao').select('numero').eq('documento_id', documentoId).order('numero', { ascending: false }).limit(1).maybeSingle();
  if (ultima.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  const numero = (ultima.data?.numero ?? 0) + 1;
  const criado = await cliente.from('documento_versao').insert({
    id: crypto.randomUUID(),
    fazenda_id: pedido.fazendaId,
    documento_id: documentoId,
    numero,
    entrada: pedido.entrada,
  });
  if (criado.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  return sucesso(numero);
}

async function publicar(cliente: Cliente, pedido: Pedido, documentoId: string, numero: number, autorId: string) {
  const publicado = await cliente
    .from('documento_versao')
    .update({
      estado: 'publicada',
      vigente_desde: hoje(),
      publicado_por: autorId,
      publicado_em: new Date(relogioDoServidor.agora()).toISOString(),
      padrao_versoes: {},
      regra_versao: '1.0.0',
      entrada: pedido.entrada,
    })
    .eq('documento_id', documentoId)
    .eq('fazenda_id', pedido.fazendaId)
    .eq('numero', numero)
    .select('id')
    .single();
  if (publicado.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  const documento = await cliente.from('documento').update({ estado: 'publicado', versao_publicada_id: publicado.data.id }).eq('id', documentoId);
  if (documento.error !== null) return falha(falhaNaFuncao('defeito', { codigo: 'falha_no_servidor' }));
  return sucesso({ versao: numero, publicada: true as const });
}

export function definirSalvarDocumentoDoCliente(): DefinicaoDaFuncao<Pedido, { readonly versao: number; readonly publicada: boolean }> {
  return {
    nome: 'salvar-documento-do-cliente',
    entrada: esquema,
    executar: async (pedido, { usuario }) => {
      const cliente = criarClienteDoServidor(lerAmbienteDoServidor());
      const autor = await criarLeitorDoUsuarioSupabase(cliente)(usuario.id);
      const permitido = autorizar(autor, ACAO[pedido.tipo][pedido.acao], { id: pedido.fazendaId });
      if (!permitido.ok) return falha(falhaNaFuncao('sem_permissao', { codigo: permitido.erro.codigo }));
      const documento = await documentoAtual(cliente, pedido);
      if (!documento.ok) return documento;
      const numero = await garantirRascunho(cliente, pedido, documento.valor.id);
      if (!numero.ok) return numero;
      if (pedido.acao === 'rascunho') return sucesso({ versao: numero.valor, publicada: false });
      return publicar(cliente, pedido, documento.valor.id, numero.valor, usuario.id);
    },
  };
}
