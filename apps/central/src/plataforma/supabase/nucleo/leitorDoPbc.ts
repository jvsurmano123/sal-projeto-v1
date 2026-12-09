import type { DadosDaTela, DadosDoPbcDaTelaDeVisao, FalhaDeConexao, Leitura } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import {
  TIPOS_DO_REBANHO,
  diasAntes,
  falhaDaPrimeiraResposta,
  nomeDoObjeto,
  type BaseDoPbc,
  type DependenciasDoPbc,
  type LinhaDaAcao,
  type LinhaDaEntrega,
  type LinhaDaFazenda,
} from './auxiliaresDoPbc.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import { lerCategoriasDaVersao } from './categoriasDaVersao.ts';
import { lerComplementosDoPbc } from './consultasDoPbc.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import { lerPastosDaFazenda } from './lerPastosDaFazenda.ts';
import { montarPbc } from './montagemDoPbc.ts';

const COLUNAS_DO_EVENTO = 'tipo, dia_fato, payload';
const COLUNAS_DA_ENTREGA =
  'entregue_em, documento_versao!entrega_documento_versao_id_fk (numero, documento!documento_versao_documento_id_fk (tipo, ano))';

type Dependencias = DependenciasDoPbc & { readonly lerFuso: ReturnType<typeof criarLeitorDoFuso> };
type Cabecalho = Pick<BaseDoPbc, 'fazenda' | 'consultora' | 'categorias' | 'versaoDoPan' | 'aparelhos' | 'reais'>;
type Movimento = Pick<BaseDoPbc, 'distribuicoes' | 'rebanhoEventos' | 'acoes' | 'alertas' | 'entregas'>;

async function lerFazenda(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Resultado<LinhaDaFazenda, FalhaDeConexao>> {
  const lida = await cliente
    .from('fazenda')
    .select('nome, cliente_id, cliente (nome)')
    .eq('id', fazendaId)
    .maybeSingle();
  if (lida.error !== null) return falha(falhaDaConsulta(lida.status));
  if (lida.data === null) return falha({ codigo: 'falha_no_servidor' });
  return sucesso(lida.data);
}

async function carregarCabecalho(
  { cliente }: Dependencias,
  fazendaId: string,
  ano: number,
): Promise<Resultado<Cabecalho, FalhaDeConexao>> {
  const fazendaLida = await lerFazenda(cliente, fazendaId);
  if (!fazendaLida.ok) return fazendaLida;
  const fazenda = fazendaLida.valor;
  const [atribuicao, documento, aparelhos, reais] = await Promise.all([
    cliente
      .from('atribuicao_cliente')
      .select('usuario (nome)')
      .eq('cliente_id', fazenda.cliente_id)
      .is('fim', null)
      .order('inicio', { ascending: false })
      .limit(1)
      .maybeSingle(),
    cliente
      .from('documento')
      .select('versao_publicada_id')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'pan')
      .eq('ano', ano)
      .order('criado_em', { ascending: false })
      .limit(1)
      .maybeSingle(),
    cliente.from('aparelho').select('pendentes').eq('fazenda_id', fazendaId),
    cliente.rpc('ve_valores_em_reais', { p_fazenda_id: fazendaId }),
  ]);
  const falhaDasRespostas = falhaDaPrimeiraResposta([atribuicao, documento, aparelhos, reais]);
  if (falhaDasRespostas !== undefined) return falha(falhaDasRespostas);
  const versaoDoPan = documento.data?.versao_publicada_id ?? null;
  const categorias =
    versaoDoPan === null ? { ok: true as const, valor: [] } : await lerCategoriasDaVersao(cliente, versaoDoPan);
  if (!categorias.ok) return falha(falhaDaConsulta(categorias.status));
  return sucesso({
    fazenda,
    consultora:
      nomeDoObjeto(atribuicao.data === null ? null : Reflect.get(atribuicao.data, 'usuario')) ?? 'Equipe Máxima',
    categorias: categorias.valor,
    versaoDoPan,
    aparelhos: aparelhos.data ?? [],
    reais: reais.data === true,
  });
}

type PeriodoDasConsultas = { readonly fazendaId: string; readonly inicio30: string; readonly inicio365: string };

async function carregarMovimento(
  { cliente }: Dependencias,
  periodo: PeriodoDasConsultas,
): Promise<Resultado<Movimento, FalhaDeConexao>> {
  const [distribuicoes, rebanhoEventos, acoes, alertas, entregas] = await Promise.all([
    cliente
      .from('evento')
      .select(COLUNAS_DO_EVENTO)
      .eq('fazenda_id', periodo.fazendaId)
      .eq('tipo', 'distribuicao')
      .in('situacao', ['aceito', 'em_revisao'])
      .gte('dia_fato', periodo.inicio30),
    cliente
      .from('evento')
      .select(COLUNAS_DO_EVENTO)
      .eq('fazenda_id', periodo.fazendaId)
      .in('tipo', TIPOS_DO_REBANHO)
      .in('situacao', ['aceito', 'em_revisao'])
      .gte('dia_fato', periodo.inicio365),
    cliente.from('acao_do_plano').select('prazo, situacao').eq('fazenda_id', periodo.fazendaId),
    cliente.from('alerta_da_fazenda').select('gravidade, situacao').eq('fazenda_id', periodo.fazendaId),
    cliente.from('entrega').select(COLUNAS_DA_ENTREGA).eq('fazenda_id', periodo.fazendaId).limit(4),
  ]);
  const falhaDasRespostas = falhaDaPrimeiraResposta([distribuicoes, rebanhoEventos, acoes, alertas, entregas]);
  if (falhaDasRespostas !== undefined) return falha(falhaDasRespostas);
  const linhasDasAcoes: ReadonlyArray<LinhaDaAcao> = acoes.data ?? [];
  const linhasDasEntregas: ReadonlyArray<LinhaDaEntrega> = entregas.data ?? [];
  return sucesso({
    distribuicoes: distribuicoes.data ?? [],
    rebanhoEventos: rebanhoEventos.data ?? [],
    acoes: linhasDasAcoes,
    alertas: alertas.data ?? [],
    entregas: linhasDasEntregas,
  });
}

async function carregarBase(
  { cliente, relogio, lerFuso }: Dependencias,
  fazendaId: string,
): Promise<Resultado<BaseDoPbc, FalhaDeConexao>> {
  const hojeIso = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
  if (hojeIso === null) return falha({ codigo: 'falha_no_servidor' });
  const ano = Number(hojeIso.slice(0, 4));
  const [cabecalho, movimento] = await Promise.all([
    carregarCabecalho({ cliente, relogio, lerFuso }, fazendaId, ano),
    carregarMovimento(
      { cliente, relogio, lerFuso },
      { fazendaId, inicio30: diasAntes(hojeIso, 30), inicio365: diasAntes(hojeIso, 365) },
    ),
  ]);
  if (!cabecalho.ok) return cabecalho;
  if (!movimento.ok) return movimento;
  return sucesso({
    ...cabecalho.valor,
    ...movimento.valor,
    hojeIso,
    ano,
    mes: Number(hojeIso.slice(5, 7)),
    inicio90: diasAntes(hojeIso, 90),
  });
}

export function criarLeitorDoPbc({ cliente, relogio }: DependenciasDoPbc) {
  const lerFuso = criarLeitorDoFuso(cliente);
  const dependencias: Dependencias = { cliente, relogio, lerFuso };
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDoPbcDaTelaDeVisao>> => {
    const pastagem = await lerPastosDaFazenda(dependencias, fazendaId);
    if (!pastagem.ok) return falha(pastagem.erro);
    const base = await carregarBase(dependencias, fazendaId);
    if (!base.ok) return falha(base.erro);
    const complementos = await lerComplementosDoPbc(dependencias, {
      fazendaId,
      versaoDoPan: base.valor.versaoDoPan,
      mes: base.valor.mes,
      modoDosReais: base.valor.reais ? 'ver' : 'nao_ver',
    });
    if (!complementos.ok) return falha(complementos.erro);
    return sucesso({ origem: 'real', conteudo: montarPbc(base.valor, pastagem, complementos.valor) });
  };
}
