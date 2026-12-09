import { sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { linhasDa, lerFuso, lerNomes, type Lido } from './consultasDaFazenda.ts';
import { DIAS_DO_HISTORICO, type LinhasDasDistribuicoes } from './distribuicoesDaFazenda.ts';
import { diaNoFuso, somarDias } from './formatos.ts';
import type { LinhasDasRevisoes } from './revisoesDaFazenda.ts';

const COLUNAS_DO_EVENTO = 'id, tipo, dia_fato, registrado_em, autor_id, situacao, payload';

export async function lerLinhasDasRevisoes(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Lido<LinhasDasRevisoes>> {
  const [fuso, nomes, revisoes] = await Promise.all([
    lerFuso(cliente, fazendaId),
    lerNomes(cliente, fazendaId),
    cliente
      .from('evento_revisao')
      .select('evento_id, motivo, detalhe, criado_em')
      .eq('fazenda_id', fazendaId)
      .is('resolucao', null),
  ]);
  if (!fuso.ok) return fuso;
  if (!nomes.ok) return nomes;
  const r = linhasDa(revisoes);
  if (!r.ok) return r;
  const ids = r.valor.map((revisao) => revisao.evento_id);
  const eventos = linhasDa(
    await cliente.from('evento').select(COLUNAS_DO_EVENTO).eq('fazenda_id', fazendaId).in('id', ids),
  );
  if (!eventos.ok) return eventos;
  return sucesso({ fuso: fuso.valor, nomes: nomes.valor, revisoes: r.valor, eventos: eventos.valor });
}

function consultasDasDistribuicoes(cliente: ClienteSupabase, fazendaId: string, inicio: string) {
  return Promise.all([
    cliente
      .from('evento')
      .select(COLUNAS_DO_EVENTO)
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'distribuicao')
      .gte('dia_fato', inicio)
      .in('situacao', ['aceito', 'em_revisao', 'aguardando_aprovacao']),
    cliente.from('cocho').select('id, pasto_id').eq('fazenda_id', fazendaId),
    cliente.from('pasto').select('id, nome, retiro_id, ativo').eq('fazenda_id', fazendaId).order('nome'),
    cliente.from('retiro').select('id, nome').eq('fazenda_id', fazendaId),
    cliente.from('embalagem').select('suplemento_id, peso_kg').eq('fazenda_id', fazendaId).eq('ativo', true),
    cliente.from('lote').select('id, nome').eq('fazenda_id', fazendaId),
    cliente.from('lote_composicao').select('lote_id, categoria_id, cabecas').eq('fazenda_id', fazendaId),
    cliente.from('suplemento').select('id, consumo_referencia_g').eq('fazenda_id', fazendaId),
    cliente
      .from('documento')
      .select('versao_publicada_id')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'pan')
      .not('versao_publicada_id', 'is', null),
    cliente.from('pan_item').select('documento_versao_id, categoria_id, mes, g_cab_dia').eq('fazenda_id', fazendaId),
    cliente
      .from('pan_rebanho_planejado')
      .select('documento_versao_id, categoria_id, mes, cabecas')
      .eq('fazenda_id', fazendaId),
  ]);
}

function lerCadastro(consultas: Awaited<ReturnType<typeof consultasDasDistribuicoes>>) {
  const [eventos, cochos, pastos, retiros, embalagens, lotes, composicoes, suplementos] = consultas;
  const e = linhasDa(eventos);
  if (!e.ok) return e;
  const c = linhasDa(cochos);
  if (!c.ok) return c;
  const p = linhasDa(pastos);
  if (!p.ok) return p;
  const r = linhasDa(retiros);
  if (!r.ok) return r;
  const pesos = linhasDa(embalagens);
  const l = linhasDa(lotes);
  if (!l.ok) return l;
  const composicao = linhasDa(composicoes);
  if (!composicao.ok) return composicao;
  const suplemento = linhasDa(suplementos);
  if (!suplemento.ok) return suplemento;
  return sucesso({
    eventos: e.valor,
    cochos: c.valor,
    pastos: p.valor,
    retiros: r.valor,
    pesos: pesos.ok ? pesos.valor.map((linha) => ({ suplementoId: linha.suplemento_id, pesoKg: linha.peso_kg })) : [],
    lotes: l.valor,
    composicoes: composicao.valor,
    suplementos: suplemento.valor,
  });
}

function lerPan(consultas: Awaited<ReturnType<typeof consultasDasDistribuicoes>>) {
  const [, , , , , , , , panPublicados, panItens, panRebanho] = consultas;
  const publicados = linhasDa(panPublicados);
  if (!publicados.ok) return publicados;
  const itens = linhasDa(panItens);
  if (!itens.ok) return itens;
  const rebanho = linhasDa(panRebanho);
  if (!rebanho.ok) return rebanho;
  return sucesso({
    panPublicados: publicados.valor.flatMap((linha) =>
      linha.versao_publicada_id === null ? [] : [{ versao_publicada_id: linha.versao_publicada_id }],
    ),
    panItens: itens.valor,
    panRebanho: rebanho.valor,
  });
}

function lerConsultas(consultas: Awaited<ReturnType<typeof consultasDasDistribuicoes>>) {
  const cadastro = lerCadastro(consultas);
  if (!cadastro.ok) return cadastro;
  const pan = lerPan(consultas);
  if (!pan.ok) return pan;
  return sucesso({ ...cadastro.valor, ...pan.valor });
}

export async function lerLinhasDasDistribuicoes(
  cliente: ClienteSupabase,
  fazendaId: string,
  agora: number,
): Promise<Lido<LinhasDasDistribuicoes>> {
  const fuso = await lerFuso(cliente, fazendaId);
  if (!fuso.ok) return fuso;
  const fim = diaNoFuso(agora, fuso.valor);
  const inicio = somarDias(fim, 1 - DIAS_DO_HISTORICO);
  const [nomes, consultas] = await Promise.all([
    lerNomes(cliente, fazendaId),
    consultasDasDistribuicoes(cliente, fazendaId, inicio),
  ]);
  if (!nomes.ok) return nomes;
  const lidas = lerConsultas(consultas);
  if (!lidas.ok) return lidas;
  return sucesso({
    fuso: fuso.valor,
    agora,
    inicio,
    fim,
    eventos: lidas.valor.eventos,
    cochos: lidas.valor.cochos,
    pastos: lidas.valor.pastos,
    retiros: lidas.valor.retiros,
    pesos: lidas.valor.pesos,
    nomes: nomes.valor,
    lotes: lidas.valor.lotes,
    composicoes: lidas.valor.composicoes,
    suplementos: lidas.valor.suplementos,
    panPublicados: lidas.valor.panPublicados,
    panItens: lidas.valor.panItens,
    panRebanho: lidas.valor.panRebanho,
  });
}
