import {
  areasDosTratosDoMes,
  type AreasDosTratosDoPbc,
  type ComplementosDoPbc,
  type FalhaDeConexao,
  type MetaDoPbc,
  type PedidoDosComplementosDoPbc,
  type Relogio,
} from '@central/aplicacao';
import { falha, sucesso, type Fuso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaPrimeiraResposta } from './auxiliaresDoPbc.ts';
import { criarLeitorDasMetas } from './leitorDasMetas.ts';
import { criarLeitorDosTratos } from './leitorDosTratos.ts';

const COLUNAS_DO_EVENTO = 'tipo, dia_fato, payload';

type Leitura = Awaited<ReturnType<ReturnType<typeof criarLeitorDosTratos>>>;
type LeituraDasMetas = Awaited<ReturnType<ReturnType<typeof criarLeitorDasMetas>>>;

type ComplementosLidos = {
  readonly itensDoPan: ReadonlyArray<{ readonly categoria_id: string; readonly g_cab_dia: number | null }>;
  readonly rebanhoPlanejado: ReadonlyArray<{ readonly categoria_id: string; readonly cabecas: number }>;
  readonly suplementosDoPan: ReadonlyArray<{ readonly suplemento_id: string; readonly peso_saco_kg: number | null }>;
  readonly custos: ReadonlyArray<{ readonly suplemento_id: string | null; readonly custo_kg: number | null }>;
  readonly tratos: Leitura;
  readonly metas: LeituraDasMetas;
  readonly chuvas: ReadonlyArray<{ readonly tipo: string; readonly dia_fato: string; readonly payload: unknown }>;
};

type PedidoDeComplementos = PedidoDosComplementosDoPbc;

function metasDoPbc(metas: LeituraDasMetas): ReadonlyArray<MetaDoPbc> {
  if (!metas.ok) return [];
  return metas.valor.conteudo.indicadores.slice(0, 3).map((indicador) => ({
    rotulo: `${indicador.nome} · acordado ${indicador.acordado ?? indicador.sugestao}`,
    valor: indicador.situacao.palavra,
    tom: indicador.situacao.estado === 'estimated' ? 'estimado' : indicador.situacao.estado,
  }));
}

function tratosDoMes(tratos: Leitura, mes: number): AreasDosTratosDoPbc | null {
  if (!tratos.ok) return null;
  return areasDosTratosDoMes(
    tratos.valor.conteudo.operacoes.map((operacao) => ({
      mes: operacao.mesNumero,
      areaPlanejadaHa: operacao.areaPlanejadaHa,
      areaFeitaHa: operacao.execucoes.reduce((total, execucao) => total + execucao.areaFeitaHa, 0),
    })),
    mes,
  );
}

type Dependencias = {
  readonly cliente: ClienteSupabase;
  readonly relogio: Relogio;
  readonly lerFuso: (fazendaId: string) => Promise<Fuso>;
};

async function lerDoPan(
  cliente: ClienteSupabase,
  pedido: PedidoDeComplementos,
): Promise<
  Resultado<Pick<ComplementosLidos, 'itensDoPan' | 'rebanhoPlanejado' | 'suplementosDoPan' | 'custos'>, FalhaDeConexao>
> {
  const { versaoDoPan, mes } = pedido;
  if (versaoDoPan === null) return sucesso({ itensDoPan: [], rebanhoPlanejado: [], suplementosDoPan: [], custos: [] });
  const [itensDoPan, rebanhoPlanejado, suplementosDoPan, custos] = await Promise.all([
    cliente.from('pan_item').select('categoria_id, g_cab_dia').eq('documento_versao_id', versaoDoPan),
    cliente
      .from('pan_rebanho_planejado')
      .select('categoria_id, cabecas')
      .eq('documento_versao_id', versaoDoPan)
      .eq('mes', mes),
    cliente.from('pan_suplemento').select('suplemento_id, peso_saco_kg').eq('documento_versao_id', versaoDoPan),
    pedido.modoDosReais === 'ver'
      ? cliente.from('pan_suplemento_custo').select('suplemento_id, custo_kg').eq('documento_versao_id', versaoDoPan)
      : Promise.resolve({ data: [], error: null, status: 200 }),
  ]);
  const falhaDasRespostas = falhaDaPrimeiraResposta([itensDoPan, rebanhoPlanejado, suplementosDoPan, custos]);
  if (falhaDasRespostas !== undefined) return falha(falhaDasRespostas);
  return sucesso({
    itensDoPan: itensDoPan.data ?? [],
    rebanhoPlanejado: rebanhoPlanejado.data ?? [],
    suplementosDoPan: suplementosDoPan.data ?? [],
    custos: custos.data ?? [],
  });
}

async function lerDoPeriodo(
  { cliente, relogio, lerFuso }: Dependencias,
  pedido: PedidoDeComplementos,
): Promise<Resultado<Pick<ComplementosLidos, 'tratos' | 'metas' | 'chuvas'>, FalhaDeConexao>> {
  const [tratos, metas, chuvas] = await Promise.all([
    criarLeitorDosTratos({ cliente, relogio, lerFuso })(pedido.fazendaId),
    criarLeitorDasMetas({ cliente, relogio })(pedido.fazendaId),
    cliente
      .from('evento')
      .select(COLUNAS_DO_EVENTO)
      .eq('fazenda_id', pedido.fazendaId)
      .eq('tipo', 'chuva')
      .in('situacao', ['aceito', 'em_revisao'])
      .limit(2000),
  ]);
  const falhaDasRespostas = falhaDaPrimeiraResposta([chuvas]);
  if (falhaDasRespostas !== undefined) return falha(falhaDasRespostas);
  return sucesso({ tratos, metas, chuvas: chuvas.data ?? [] });
}

export async function lerComplementosDoPbc(
  dependencias: Dependencias,
  pedido: PedidoDeComplementos,
): Promise<Resultado<ComplementosDoPbc, FalhaDeConexao>> {
  const [painel, periodo] = await Promise.all([
    lerDoPan(dependencias.cliente, pedido),
    lerDoPeriodo(dependencias, pedido),
  ]);
  if (!painel.ok) return painel;
  if (!periodo.ok) return periodo;
  return sucesso({
    ...painel.valor,
    chuvas: periodo.valor.chuvas,
    tratosDoMes: tratosDoMes(periodo.valor.tratos, pedido.mes),
    metas: metasDoPbc(periodo.valor.metas),
  });
}
