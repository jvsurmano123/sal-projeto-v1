import type { Json } from '@central/contratos';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { criarCadastro, criarEvento, criarUsuario } from './motorDeDerivadosSupabase.fixtures.ts';

export const D2 = {
  cliente: 'c9f20000-0000-4000-8000-000000000001',
  fazenda: 'c9f30000-0000-4000-8000-000000000001',
  loteEvento: 'c9f40000-0000-4000-8000-000000000001',
  lote: 'c9f50000-0000-4000-8000-000000000001',
  composicao: 'c9f60000-0000-4000-8000-000000000001',
  morte: 'c9f70000-0000-4000-8000-000000000001',
  suplemento: 'c9f80000-0000-4000-8000-000000000001',
  saldo: 'c9f90000-0000-4000-8000-000000000001',
  distribuicao: 'c9fa0000-0000-4000-8000-000000000001',
  insumo: 'c9fb0000-0000-4000-8000-000000000001',
  calendario: 'c9fc0000-0000-4000-8000-000000000001',
  calendarioVersao: 'c9fc0000-0000-4000-8000-000000000002',
  itemSanitario: 'c9fc0000-0000-4000-8000-000000000003',
  pan: 'c9fd0000-0000-4000-8000-000000000001',
  panVersao: 'c9fd0000-0000-4000-8000-000000000002',
  panItem: 'c9fd0000-0000-4000-8000-000000000003',
} as const;

export async function categoriaGarrote(cliente: ClienteDoServidor): Promise<string> {
  const { data, error } = await cliente
    .from('categoria_animal_vigente')
    .select('id')
    .eq('codigo', 'garrote')
    .maybeSingle();
  if (error !== null || data === null) throw new Error(`D2.1: ${error?.message ?? 'sem garrote'}`);
  return data.id;
}

async function inserirEvento(
  cliente: ClienteDoServidor,
  evento: {
    readonly id: string;
    readonly tipo: string;
    readonly diaFato: string;
    readonly autorId: string;
    readonly payload: NonNullable<Json>;
  },
): Promise<void> {
  const { error } = await cliente.from('evento').insert({
    id: evento.id,
    fazenda_id: D2.fazenda,
    tipo: evento.tipo,
    dia_fato: evento.diaFato,
    registrado_em: `${evento.diaFato}T12:00:00.000Z`,
    sincronizado_em: `${evento.diaFato}T12:00:00.000Z`,
    autor_id: evento.autorId,
    origem: 'app_campo',
    payload: evento.payload,
    payload_versao: 1,
    situacao: 'aceito',
    regra_versao: 'contrato',
  });
  if (error !== null) throw new Error(`D2.1: ${error.message}`);
}

async function criarEventoDoLote(cliente: ClienteDoServidor, autor: string): Promise<void> {
  await criarEvento(cliente, {
    id: D2.loteEvento,
    fazendaId: D2.fazenda,
    autorId: autor,
    tipo: 'lote_criado',
    situacao: 'aceito',
    diaFato: '2026-01-01',
    registradoEm: '2026-01-01T12:00:00.000Z',
    sincronizadoEm: '2026-01-01T12:00:00.000Z',
    origem: 'central',
  });
}

async function criarLoteEComposicao(cliente: ClienteDoServidor, categoriaId: string): Promise<void> {
  const lote = await cliente.from('lote').insert({
    id: D2.lote,
    fazenda_id: D2.fazenda,
    codigo: 'L-0001',
    nome: 'Lote do contrato D2.1',
    local_tipo: 'pasto',
    local_id: 'c9fe0000-0000-4000-8000-000000000001',
    situacao: 'ativo',
    versao: 1,
    criado_por_evento_id: D2.loteEvento,
  });
  if (lote.error !== null) throw new Error(`D2.1: ${lote.error.message}`);
  const composicao = await cliente.from('lote_composicao').insert({
    id: D2.composicao,
    fazenda_id: D2.fazenda,
    lote_id: D2.lote,
    categoria_id: categoriaId,
    sexo: 'macho',
    era: '2025-01-01',
    cabecas: 10,
  });
  if (composicao.error !== null) throw new Error(`D2.1: ${composicao.error.message}`);
}

async function criarEstoque(cliente: ClienteDoServidor, autor: string): Promise<void> {
  const suplemento = await cliente.from('suplemento').insert({
    id: D2.suplemento,
    fazenda_id: D2.fazenda,
    nome: 'Mineral do contrato D2.1',
    tipo: 'mineral',
    consumo_referencia_g: 80,
  });
  if (suplemento.error !== null) throw new Error(`D2.1: ${suplemento.error.message}`);
  const saldo = await cliente.from('estoque_saldo').insert({
    id: D2.saldo,
    fazenda_id: D2.fazenda,
    suplemento_id: D2.suplemento,
    sacos: 1,
  });
  if (saldo.error !== null) throw new Error(`D2.1: ${saldo.error.message}`);
  await inserirEvento(cliente, {
    id: D2.distribuicao,
    tipo: 'distribuicao',
    diaFato: '2026-12-01',
    autorId: autor,
    payload: { suplementoId: D2.suplemento, sacos: 30 },
  });
}

type DocumentoDoContrato = {
  readonly id: string;
  readonly versao: string;
  readonly tipo: string;
  readonly autor: string;
};

async function criarRascunhoPublicavel(cliente: ClienteDoServidor, documento: DocumentoDoContrato): Promise<void> {
  const criado = await cliente.from('documento').insert({
    id: documento.id,
    fazenda_id: D2.fazenda,
    tipo: documento.tipo,
    ano: 2026,
    estado: 'rascunho',
  });
  if (criado.error !== null) throw new Error(`D2.1: ${criado.error.message}`);
  const versao = await cliente.from('documento_versao').insert({
    id: documento.versao,
    fazenda_id: D2.fazenda,
    documento_id: documento.id,
    numero: 1,
    estado: 'rascunho',
    regra_versao: 'contrato',
  });
  if (versao.error !== null) throw new Error(`D2.1: ${versao.error.message}`);
}

async function publicarVersao(cliente: ClienteDoServidor, documento: DocumentoDoContrato): Promise<void> {
  const versao = await cliente
    .from('documento_versao')
    .update({
      estado: 'publicada',
      vigente_desde: '2026-01-01',
      publicado_por: documento.autor,
      publicado_em: '2026-12-10T12:00:00.000Z',
    })
    .eq('id', documento.versao);
  if (versao.error !== null) throw new Error(`D2.1: ${versao.error.message}`);
  const publicado = await cliente
    .from('documento')
    .update({ estado: 'publicado', versao_publicada_id: documento.versao })
    .eq('id', documento.id);
  if (publicado.error !== null) throw new Error(`D2.1: ${publicado.error.message}`);
}

async function criarCalendario(cliente: ClienteDoServidor, autor: string, categoriaId: string): Promise<void> {
  const insumo = await cliente.from('insumo_fazenda').insert({
    id: D2.insumo,
    fazenda_id: D2.fazenda,
    nome: 'Vacina do contrato D2.1',
    tipo: 'sanidade',
  });
  if (insumo.error !== null) throw new Error(`D2.1: ${insumo.error.message}`);
  const calendario = {
    id: D2.calendario,
    versao: D2.calendarioVersao,
    tipo: 'calendario_sanitario',
    autor,
  };
  await criarRascunhoPublicavel(cliente, calendario);
  const item = await cliente.from('calendario_sanitario_item').insert({
    id: D2.itemSanitario,
    fazenda_id: D2.fazenda,
    documento_versao_id: D2.calendarioVersao,
    categoria_id: categoriaId,
    mes: 11,
    produto_id: D2.insumo,
    dose: 5,
    unidade_dose: 'ml',
    obrigatorio: true,
  });
  if (item.error !== null) throw new Error(`D2.1: ${item.error.message}`);
  await publicarVersao(cliente, calendario);
}

export async function montarCenarioD2(
  cliente: ClienteDoServidor,
): Promise<{ readonly autor: string; readonly categoriaId: string }> {
  const categoriaId = await categoriaGarrote(cliente);
  const autor = await criarUsuario(cliente, { email: 'd21@contrato.teste', nome: 'Autor do contrato D2.1' });
  await criarCadastro(cliente, {
    cliente: D2.cliente,
    fazenda: D2.fazenda,
    cpf: '10000000051',
    nome: 'Fazenda do contrato D2.1',
  });
  await criarEventoDoLote(cliente, autor);
  await criarLoteEComposicao(cliente, categoriaId);
  await inserirEvento(cliente, {
    id: D2.morte,
    tipo: 'morte',
    diaFato: '2026-12-01',
    autorId: autor,
    payload: { cabecas: 5 },
  });
  await criarEstoque(cliente, autor);
  await criarCalendario(cliente, autor, categoriaId);
  return { autor, categoriaId };
}

export async function publicarPan(cliente: ClienteDoServidor, autor: string, categoriaId: string): Promise<void> {
  const pan = { id: D2.pan, versao: D2.panVersao, tipo: 'pan', autor };
  await criarRascunhoPublicavel(cliente, pan);
  const item = await cliente.from('pan_item').insert({
    id: D2.panItem,
    fazenda_id: D2.fazenda,
    documento_versao_id: D2.panVersao,
    categoria_id: categoriaId,
    mes: 12,
    sem_suplementacao: true,
  });
  if (item.error !== null) throw new Error(`D2.1: ${item.error.message}`);
  await publicarVersao(cliente, pan);
}

export async function registrarAjusteDeMortalidade(cliente: ClienteDoServidor, autor: string): Promise<void> {
  const versao = await cliente
    .from('padrao_versao')
    .select('id')
    .eq('tipo', 'alertas')
    .eq('estado', 'publicada')
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (versao.error !== null || versao.data === null) throw new Error('D2.1: sem padrão de alertas publicado');
  const ajuste = await cliente.from('padrao_ajuste_fazenda').insert({
    id: 'c9ff0000-0000-4000-8000-000000000001',
    fazenda_id: D2.fazenda,
    padrao_versao_id: versao.data.id,
    padrao_tipo: 'alertas',
    chave: 'mortalidade.percentual',
    valor: 1000,
    justificativa: 'Contrato D2.1',
    autor_id: autor,
  });
  if (ajuste.error !== null) throw new Error(`D2.1: ${ajuste.error.message}`);
}

export async function inserirAplicacaoSanitaria(cliente: ClienteDoServidor, autor: string): Promise<void> {
  await inserirEvento(cliente, {
    id: 'c9ff0000-0000-4000-8000-000000000002',
    tipo: 'aplicacao_sanitaria',
    diaFato: '2026-11-15',
    autorId: autor,
    payload: { itemId: D2.itemSanitario },
  });
}

export async function inserirNovaMorte(cliente: ClienteDoServidor, autor: string): Promise<void> {
  await inserirEvento(cliente, {
    id: 'c9ff0000-0000-4000-8000-000000000003',
    tipo: 'morte',
    diaFato: '2026-12-02',
    autorId: autor,
    payload: { cabecas: 5 },
  });
}
