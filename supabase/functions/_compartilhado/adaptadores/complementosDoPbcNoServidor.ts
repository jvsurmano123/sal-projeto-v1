import {
  areasDosTratosDoMes,
  operacoesDosTratosNoPbc,
  type AreasDosTratosDoPbc,
  type ComplementosDoPbc,
  type ExecucaoLidaDosTratosNoPbc,
  type FalhaDeConexao,
  type OperacaoLidaDosTratosNoPbc,
  type PedidoDosComplementosDoPbc,
} from '@central/aplicacao';
import { esquemaDaEntradaDosTratos } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { lerTodasAsPaginas } from './todasAsPaginas.ts';

const SITUACOES_DOS_TRATOS = ['aceito', 'em_revisao', 'aguardando_aprovacao'];

type RespostaLida = { readonly error: unknown; readonly status: number };

function primeiraFalha(respostas: ReadonlyArray<RespostaLida>): FalhaDeConexao | undefined {
  const comErro = respostas.find((resposta) => resposta.error !== null && resposta.error !== undefined);
  return comErro === undefined ? undefined : falhaDoSupabase(comErro.status);
}

function campo(payload: unknown, chave: string): unknown {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return undefined;
  return Reflect.get(payload, chave);
}

function execucaoDoEvento(payload: unknown): ExecucaoLidaDosTratosNoPbc | undefined {
  const operacaoId = campo(payload, 'operacaoId');
  const pastoId = campo(payload, 'pastoId');
  const areaFeitaHa = campo(payload, 'areaFeitaHa');
  const quantidadeKg = campo(payload, 'quantidadeKg');
  if (typeof operacaoId !== 'string' || typeof pastoId !== 'string') return undefined;
  if (typeof areaFeitaHa !== 'number' || !Number.isFinite(areaFeitaHa)) return undefined;
  if (typeof quantidadeKg !== 'number' || !Number.isFinite(quantidadeKg)) return undefined;
  return { operacaoId, pastoId, areaFeitaHa };
}

type LinhaDaOperacaoVigente = {
  readonly operacao_id: string;
  readonly mes: number;
  readonly pasto_id: string;
  readonly area_ha: number;
};

function operacoesDaView(linhas: ReadonlyArray<LinhaDaOperacaoVigente>): ReadonlyArray<OperacaoLidaDosTratosNoPbc> {
  const porOperacao = new Map<string, { mes: number; pastos: { pastoId: string; areaHa: number }[] }>();
  for (const linha of linhas) {
    const atual = porOperacao.get(linha.operacao_id) ?? { mes: linha.mes, pastos: [] };
    atual.pastos.push({ pastoId: linha.pasto_id, areaHa: linha.area_ha });
    porOperacao.set(linha.operacao_id, atual);
  }
  return [...porOperacao].map(([id, { mes, pastos }]) => ({ id, mes, pastos }));
}

type VersaoDosTratos = { readonly estado: string; readonly entrada: unknown };

function operacoesDoDocumento(
  versoes: ReadonlyArray<VersaoDosTratos>,
  vigentes: ReadonlyArray<LinhaDaOperacaoVigente>,
): ReadonlyArray<OperacaoLidaDosTratosNoPbc> | undefined {
  const rascunho = versoes.find((versao) => versao.estado !== 'publicada');
  if (rascunho === undefined) return operacoesDaView(vigentes);
  const lida = esquemaDaEntradaDosTratos.safeParse(rascunho.entrada);
  return lida.success ? lida.data.operacoes : undefined;
}

type PedidoDosTratos = { readonly fazendaId: string; readonly ano: number; readonly mes: number };

function lerOperacoesVigentes(cliente: ClienteDoServidor, { fazendaId, ano }: PedidoDosTratos) {
  return lerTodasAsPaginas((de, ate) =>
    cliente
      .from('trato_operacao_vigente')
      .select('operacao_id, mes, pasto_id, area_ha')
      .eq('fazenda_id', fazendaId)
      .eq('ano', ano)
      .order('operacao_id')
      .order('pasto_id')
      .order('mes')
      .range(de, ate),
  );
}

function lerExecucoesDaSafra(cliente: ClienteDoServidor, { fazendaId, ano }: PedidoDosTratos) {
  return lerTodasAsPaginas((de, ate) =>
    cliente
      .from('evento')
      .select('payload')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'trato_executado')
      .gte('dia_fato', `${String(ano - 1)}-10-01`)
      .lte('dia_fato', `${String(ano)}-09-30`)
      .in('situacao', SITUACOES_DOS_TRATOS)
      .order('id')
      .range(de, ate),
  );
}

function consultarTratos(cliente: ClienteDoServidor, pedido: PedidoDosTratos) {
  return Promise.all([
    cliente
      .from('documento')
      .select('id, documento_versao!documento_versao_documento_id_fk (estado, entrada)')
      .eq('fazenda_id', pedido.fazendaId)
      .eq('tipo', 'tratos')
      .eq('ano', pedido.ano)
      .maybeSingle(),
    lerOperacoesVigentes(cliente, pedido),
    lerExecucoesDaSafra(cliente, pedido),
  ]);
}

async function lerTratosDoMes(
  cliente: ClienteDoServidor,
  pedido: PedidoDosTratos,
): Promise<Resultado<AreasDosTratosDoPbc | null, FalhaDeConexao>> {
  const [documento, vigentes, eventos] = await consultarTratos(cliente, pedido);
  const falhou = primeiraFalha([documento]);
  if (falhou !== undefined) return falha(falhou);
  if (!vigentes.ok) return vigentes;
  if (!eventos.ok) return eventos;
  const operacoes = operacoesDoDocumento(documento.data?.documento_versao ?? [], vigentes.valor);
  if (operacoes === undefined) return sucesso(null);
  const execucoes = eventos.valor.flatMap((linha) => {
    const execucao = execucaoDoEvento(linha.payload);
    return execucao === undefined ? [] : [execucao];
  });
  return sucesso(areasDosTratosDoMes(operacoesDosTratosNoPbc(operacoes, execucoes), pedido.mes));
}

async function lerDoPan(cliente: ClienteDoServidor, pedido: PedidoDosComplementosDoPbc) {
  const { versaoDoPan, mes } = pedido;
  if (versaoDoPan === null) {
    return sucesso({ itensDoPan: [], rebanhoPlanejado: [], suplementosDoPan: [], custos: [] });
  }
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
  const falhou = primeiraFalha([itensDoPan, rebanhoPlanejado, suplementosDoPan, custos]);
  if (falhou !== undefined) return falha(falhou);
  return sucesso({
    itensDoPan: itensDoPan.data ?? [],
    rebanhoPlanejado: rebanhoPlanejado.data ?? [],
    suplementosDoPan: suplementosDoPan.data ?? [],
    custos: custos.data ?? [],
  });
}

export async function lerComplementosDoPbcNoServidor(
  cliente: ClienteDoServidor,
  pedido: PedidoDosComplementosDoPbc & { readonly anoDoPlano: number },
): Promise<Resultado<ComplementosDoPbc, FalhaDeConexao>> {
  const [doPan, chuvas, tratosDoMes] = await Promise.all([
    lerDoPan(cliente, pedido),
    lerTodasAsPaginas((de, ate) =>
      cliente
        .from('evento')
        .select('tipo, dia_fato, payload')
        .eq('fazenda_id', pedido.fazendaId)
        .eq('tipo', 'chuva')
        .in('situacao', ['aceito', 'em_revisao'])
        .order('id')
        .range(de, ate),
    ),
    lerTratosDoMes(cliente, { fazendaId: pedido.fazendaId, ano: pedido.anoDoPlano, mes: pedido.mes }),
  ]);
  if (!doPan.ok) return doPan;
  if (!tratosDoMes.ok) return tratosDoMes;
  if (!chuvas.ok) return chuvas;
  return sucesso({ ...doPan.valor, chuvas: chuvas.valor, tratosDoMes: tratosDoMes.valor, metas: [] });
}
