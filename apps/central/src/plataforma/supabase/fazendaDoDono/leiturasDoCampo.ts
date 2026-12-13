import { sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { paginar } from '../paginar.ts';
import { consultaDoAnteriorNoSupabase, lerAnterioresDoReservatorio } from './anterioresDoReservatorio.ts';
import { linhasDa, lerFuso, lerNomes, type Lido } from './consultasDaFazenda.ts';
import { DIAS_DO_HISTORICO, type LinhaDaDistribuicao, type LinhasDasDistribuicoes } from './distribuicoesDaFazenda.ts';
import { diaNoFuso, somarDias } from './formatos.ts';
import type { LinhasDasRevisoes } from './revisoesDaFazenda.ts';

const COLUNAS_DO_EVENTO = 'id, tipo, dia_fato, registrado_em, autor_id, situacao, payload';
const TIPOS_DO_REBANHO = ['transferencia', 'morte', 'nascimento', 'desmama', 'mudanca_categoria', 'lote_encerrado'];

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

export function lerEventosPaginados(
  cliente: ClienteSupabase,
  fazendaId: string,
  periodo: { readonly inicio: string; readonly fim: string },
): Promise<Lido<ReadonlyArray<LinhaDaDistribuicao>>> {
  return paginar(async (de, ate) =>
    linhasDa(
      await cliente
        .from('distribuicao_valendo')
        .select(COLUNAS_DO_EVENTO)
        .eq('fazenda_id', fazendaId)
        .eq('tipo', 'distribuicao')
        .gte('dia_fato', periodo.inicio)
        .lte('dia_fato', periodo.fim)
        .in('situacao', ['aceito', 'em_revisao', 'aguardando_aprovacao'])
        .order('registrado_em')
        .order('id')
        .range(de, ate),
    ),
  );
}

function consultasDasDistribuicoes(cliente: ClienteSupabase, fazendaId: string) {
  return Promise.all([
    cliente.from('cocho').select('id, pasto_id').eq('fazenda_id', fazendaId),
    cliente.from('pasto').select('id, nome, retiro_id, ativo').eq('fazenda_id', fazendaId).order('nome'),
    cliente.from('retiro').select('id, nome').eq('fazenda_id', fazendaId),
    cliente.from('embalagem').select('suplemento_id, peso_kg').eq('fazenda_id', fazendaId).eq('ativo', true),
    cliente.from('lote').select('id, nome, situacao, criado_em').eq('fazenda_id', fazendaId),
    cliente.from('lote_composicao').select('lote_id, categoria_id, cabecas').eq('fazenda_id', fazendaId),
    cliente.from('suplemento').select('id, consumo_referencia_g').eq('fazenda_id', fazendaId),
    cliente
      .from('documento')
      .select('ano, versao_publicada_id')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'pan')
      .not('versao_publicada_id', 'is', null),
  ]);
}

function lerCadastro(consultas: Awaited<ReturnType<typeof consultasDasDistribuicoes>>) {
  const [cochos, pastos, retiros, embalagens, lotes, composicoes, suplementos, documentos] = consultas;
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
  const documento = linhasDa(documentos);
  if (!documento.ok) return documento;
  return sucesso({
    cochos: c.valor,
    pastos: p.valor,
    retiros: r.valor,
    pesos: pesos.ok ? pesos.valor.map((linha) => ({ suplementoId: linha.suplemento_id, pesoKg: linha.peso_kg })) : [],
    lotes: l.valor,
    composicoes: composicao.valor,
    suplementos: suplemento.valor,
    panPublicados: documento.valor.flatMap((linha) =>
      linha.versao_publicada_id === null || linha.ano === null
        ? []
        : [{ ano: linha.ano, versao_publicada_id: linha.versao_publicada_id }],
    ),
  });
}

async function lerPanDoAno(
  cliente: ClienteSupabase,
  fazendaId: string,
  publicados: ReadonlyArray<{ readonly versao_publicada_id: string }>,
): Promise<Lido<Pick<LinhasDasDistribuicoes, 'panItens' | 'panRebanho'>>> {
  const versoes = [...new Set(publicados.map((linha) => linha.versao_publicada_id))];
  if (versoes.length === 0) return sucesso({ panItens: [], panRebanho: [] });
  const [itens, rebanho] = await Promise.all([
    cliente
      .from('pan_item')
      .select('documento_versao_id, categoria_id, mes, g_cab_dia')
      .eq('fazenda_id', fazendaId)
      .in('documento_versao_id', versoes),
    cliente
      .from('pan_rebanho_planejado')
      .select('documento_versao_id, categoria_id, mes, cabecas')
      .eq('fazenda_id', fazendaId)
      .in('documento_versao_id', versoes),
  ]);
  const i = linhasDa(itens);
  if (!i.ok) return i;
  const r = linhasDa(rebanho);
  if (!r.ok) return r;
  return sucesso({ panItens: i.valor, panRebanho: r.valor });
}

function lerEventosDoRebanho(
  cliente: ClienteSupabase,
  fazendaId: string,
  inicio: string,
): Promise<Lido<LinhasDasDistribuicoes['eventosDoRebanho']>> {
  return paginar(async (de, ate) =>
    linhasDa(
      await cliente
        .from('evento')
        .select('id, tipo, dia_fato, payload')
        .eq('fazenda_id', fazendaId)
        .in('tipo', TIPOS_DO_REBANHO)
        .eq('situacao', 'aceito')
        .gte('dia_fato', inicio)
        .order('dia_fato')
        .order('id')
        .range(de, ate),
    ),
  );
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
  const [nomes, eventos, eventosDoRebanho, consultas] = await Promise.all([
    lerNomes(cliente, fazendaId),
    lerEventosPaginados(cliente, fazendaId, { inicio, fim }),
    lerEventosDoRebanho(cliente, fazendaId, inicio),
    consultasDasDistribuicoes(cliente, fazendaId),
  ]);
  if (!nomes.ok) return nomes;
  if (!eventos.ok) return eventos;
  if (!eventosDoRebanho.ok) return eventosDoRebanho;
  const lidas = lerCadastro(consultas);
  if (!lidas.ok) return lidas;
  const [pan, anteriores] = await Promise.all([
    lerPanDoAno(cliente, fazendaId, lidas.valor.panPublicados),
    lerAnterioresDoReservatorio(consultaDoAnteriorNoSupabase(cliente, fazendaId, inicio), {
      eventos: eventos.valor,
      cochos: lidas.valor.cochos,
    }),
  ]);
  if (!pan.ok) return pan;
  if (!anteriores.ok) return anteriores;
  return sucesso({
    fuso: fuso.valor,
    agora,
    inicio,
    fim,
    eventos: eventos.valor,
    anterioresDoReservatorio: anteriores.valor,
    eventosDoRebanho: eventosDoRebanho.valor,
    cochos: lidas.valor.cochos,
    pastos: lidas.valor.pastos,
    retiros: lidas.valor.retiros,
    pesos: lidas.valor.pesos,
    nomes: nomes.valor,
    lotes: lidas.valor.lotes,
    composicoes: lidas.valor.composicoes,
    suplementos: lidas.valor.suplementos,
    panPublicados: lidas.valor.panPublicados,
    panItens: pan.valor.panItens,
    panRebanho: pan.valor.panRebanho,
  });
}
