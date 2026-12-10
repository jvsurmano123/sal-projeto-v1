import type { Relogio } from '@central/aplicacao';
import {
  falha,
  sucesso,
  tempoPadraoPorTipoDeEntrega,
  type Resultado,
  type TempoPadraoDaEntrega,
} from '@central/dominio';
import type { ExemplosDaGestao, RecorteDaGestao } from '../../funcionalidades/gestao-regional/portas.ts';
import { aprovacoesDaRegiao, relatorioDaRegiao, type LinhaDoPedido } from './aprovacoesERelatorioDaRegiao.ts';
import {
  basesDasEntregasDaRegiao,
  lerLinhasDaBaseDasEntregas,
  type BaseDaEntregaDaRegiao,
  type PedidoDaEntregaComDocumento,
} from './baseDasEntregasDaRegiao.ts';
import {
  capacidadeEMargemDaRegiao,
  cargaDaRegiao,
  type LinhasDaCarga,
  type LinhasDoCustoDoMes,
} from './cargaDaRegiao.ts';
import { distribuicaoDaRegiao } from './distribuicaoDaRegiao.ts';
import { equipeComCarga } from './equipeComCarga.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { diaDeHoje, lerLinhasDaRegiao } from './leitorDaRegiaoSupabase.ts';
import type { LinhasDoNucleo } from './consumoDoPan.ts';
import { nucleoDaRegiao } from './nucleoDaRegiao.ts';
import { equipeDaRegiao, type LinhasDaRegiao } from './regiaoDaGestao.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';
import { satisfacaoDaRegiao, type LinhaDaResposta } from './satisfacaoDaRegiao.ts';

type Falha = { readonly codigo: string };
type Consulta<T> = PromiseLike<{
  readonly data: ReadonlyArray<T> | null;
  readonly error: unknown;
  readonly status: number;
}>;

async function todas<T>(consulta: Consulta<T>): Promise<Resultado<ReadonlyArray<T>, Falha>> {
  const resposta = await consulta;
  return resposta.error === null ? sucesso(resposta.data ?? []) : falha(falhaDaConsulta(resposta.status));
}

async function lerCarga(cliente: ClienteSupabase): Promise<Resultado<LinhasDaCarga, Falha>> {
  const [visitas, capacidades, contratos, valores] = await Promise.all([
    todas(cliente.from('visita').select('consultor_id, fazenda_id, dia, situacao, checkin_em, checkout_em')),
    todas(cliente.from('capacidade_do_consultor').select('usuario_id, horas_por_mes, vigente_desde')),
    todas(cliente.from('contrato').select('id, cliente_id, versao')),
    todas(cliente.from('contrato_valor').select('contrato_id, contrato_versao, mensalidade, vigente_desde')),
  ]);
  if (!visitas.ok) return visitas;
  if (!capacidades.ok) return capacidades;
  if (!contratos.ok) return contratos;
  if (!valores.ok) return valores;
  return sucesso({
    visitas: visitas.valor,
    capacidades: capacidades.valor,
    contratos: contratos.valor,
    valores: valores.valor,
  });
}

function ehTempoPadrao(valor: unknown): valor is TempoPadraoDaEntrega {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    typeof Reflect.get(valor, 'rotulo') === 'string' &&
    typeof Reflect.get(valor, 'horas') === 'string'
  );
}

function temposDoConteudo(conteudo: unknown): ReadonlyArray<TempoPadraoDaEntrega> {
  if (typeof conteudo !== 'object' || conteudo === null) return [];
  const tempos: unknown = Reflect.get(conteudo, 'tempos');
  return Array.isArray(tempos) ? tempos.filter(ehTempoPadrao) : [];
}

async function lerTemposDoPadrao(cliente: ClienteSupabase): Promise<Resultado<ReadonlyMap<string, number>, Falha>> {
  const versao = await cliente.from('padrao_versao_vigente').select('id').eq('tipo', 'saude').maybeSingle();
  if (versao.error !== null) return falha(falhaDaConsulta(versao.status));
  if (versao.data === null) return sucesso(new Map());
  const documento = await cliente
    .from('padrao_documento')
    .select('conteudo')
    .eq('padrao_versao_id', versao.data.id)
    .eq('padrao_tipo', 'saude')
    .maybeSingle();
  if (documento.error !== null) return falha(falhaDaConsulta(documento.status));
  return sucesso(tempoPadraoPorTipoDeEntrega(temposDoConteudo(documento.data?.conteudo)));
}

function inicioDoMes(hoje: string) {
  return `${hoje.slice(0, 7)}-01`;
}

async function lerCustoDoMes(cliente: ClienteSupabase, hoje: string): Promise<Resultado<LinhasDoCustoDoMes, Falha>> {
  const tempos = await lerTemposDoPadrao(cliente);
  if (!tempos.ok) return tempos;
  const horas = await cliente.rpc('custo_das_horas_por_cliente', {
    p_inicio: inicioDoMes(hoje),
    p_fim: hoje,
    p_horas_por_tipo: Object.fromEntries(tempos.valor),
  });
  if (horas.error !== null) return falha(falhaDaConsulta(horas.status));
  return sucesso({ comPadraoDeTempo: tempos.valor.size > 0, horasValoradas: horas.data, despesas: null });
}

async function lerCargaComCusto(cliente: ClienteSupabase, hoje: string) {
  const [carga, custo] = await Promise.all([lerCarga(cliente), lerCustoDoMes(cliente, hoje)]);
  if (!carga.ok) return carga;
  if (!custo.ok) return custo;
  return sucesso({ ...carga.valor, custo: custo.valor });
}

function lerRespostas(cliente: ClienteSupabase) {
  return todas<LinhaDaResposta>(
    cliente
      .from('resposta_de_satisfacao')
      .select('id, cliente_id, respondente_id, nota, comentario, respondido_em, trimestre'),
  );
}

async function lerNucleo(cliente: ClienteSupabase): Promise<Resultado<LinhasDoNucleo, Falha>> {
  const [fazendas, documentos, itens, rebanho, suplementos] = await Promise.all([
    todas(cliente.from('fazenda').select('id, cliente_id, regiao_id')),
    todas(
      cliente
        .from('documento')
        .select('fazenda_id, ano, versao_publicada_id')
        .eq('tipo', 'pan')
        .not('versao_publicada_id', 'is', null),
    ),
    todas(cliente.from('pan_item').select('documento_versao_id, categoria_id, mes, g_cab_dia, suplemento_id')),
    todas(cliente.from('pan_rebanho_planejado').select('documento_versao_id, categoria_id, mes, cabecas')),
    todas(cliente.from('suplemento').select('id, nome')),
  ]);
  if (!fazendas.ok) return fazendas;
  if (!documentos.ok) return documentos;
  if (!itens.ok) return itens;
  if (!rebanho.ok) return rebanho;
  if (!suplementos.ok) return suplementos;
  return sucesso({
    fazendas: fazendas.valor,
    documentos: documentos.valor,
    itens: itens.valor,
    rebanho: rebanho.valor,
    suplementos: suplementos.valor,
  });
}

type PedidosDaEntregaComBase = {
  readonly pedidos: ReadonlyArray<LinhaDoPedido & PedidoDaEntregaComDocumento>;
  readonly bases: ReadonlyMap<string, BaseDaEntregaDaRegiao>;
};

async function lerPedidos(cliente: ClienteSupabase): Promise<Resultado<PedidosDaEntregaComBase, Falha>> {
  const pedidos = await todas(
    cliente
      .from('pedido_de_aprovacao')
      .select('id, titulo, detalhe, solicitado_em, solicitante_id, aprovacao_do_documento_id')
      .eq('tipo', 'entrega')
      .eq('situacao', 'pendente'),
  );
  if (!pedidos.ok) return pedidos;
  const linhas = await lerLinhasDaBaseDasEntregas(cliente, pedidos.valor);
  if (!linhas.ok) return linhas;
  return sucesso({ pedidos: pedidos.valor, bases: basesDasEntregasDaRegiao(pedidos.valor, linhas.valor) });
}

function leitorComLinhas(cliente: ClienteSupabase, relogio: Relogio) {
  return async <E, T>(
    extra: () => Promise<Resultado<E, Falha>>,
    montar: (linhas: LinhasDaRegiao, extra: E) => T,
    recorte?: RecorteDaGestao,
  ): Promise<Resultado<T, Falha>> => {
    const [linhas, lido] = await Promise.all([lerLinhasDaRegiao(cliente, () => diaDeHoje(relogio), recorte), extra()]);
    if (!linhas.ok) return linhas;
    if (!lido.ok) return lido;
    return sucesso(montar(linhas.valor, lido.valor));
  };
}

async function lerCargaERespostas(cliente: ClienteSupabase) {
  const [carga, respostas] = await Promise.all([lerCarga(cliente), lerRespostas(cliente)]);
  if (!carga.ok) return carga;
  if (!respostas.ok) return respostas;
  return sucesso({ carga: carga.valor, respostas: respostas.valor });
}

export type LeitoresDaGestaoRegional = Pick<
  ExemplosDaGestao,
  | 'lerEquipe'
  | 'lerNucleoDaRegiao'
  | 'lerAprovacoes'
  | 'lerCapacidadeEMargem'
  | 'lerSatisfacao'
  | 'lerDistribuicao'
  | 'lerRelatorioGerencial'
  | 'lerRegioes'
>;

export function criarLeitorDaGestaoRegionalSupabase(
  cliente: ClienteSupabase,
  relogio: Relogio,
): LeitoresDaGestaoRegional {
  const comLinhas = leitorComLinhas(cliente, relogio);
  return {
    lerEquipe: (recorte) =>
      comLinhas(
        () => lerCargaComCusto(cliente, diaDeHoje(relogio)),
        (linhas, carga) => equipeComCarga(equipeDaRegiao(linhas), cargaDaRegiao(linhas, carga)),
        recorte,
      ),
    lerNucleoDaRegiao: (recorte) => comLinhas(() => lerNucleo(cliente), nucleoDaRegiao, recorte),
    lerAprovacoes: (recorte) =>
      comLinhas(
        () => lerPedidos(cliente),
        (linhas, { pedidos, bases }) => aprovacoesDaRegiao(linhas, pedidos, bases),
        recorte,
      ),
    lerCapacidadeEMargem: (recorte) =>
      comLinhas(() => lerCargaComCusto(cliente, diaDeHoje(relogio)), capacidadeEMargemDaRegiao, recorte),
    lerSatisfacao: (recorte) => comLinhas(() => lerRespostas(cliente), satisfacaoDaRegiao, recorte),
    lerDistribuicao: (recorte) => comLinhas(() => lerCarga(cliente), distribuicaoDaRegiao, recorte),
    lerRelatorioGerencial: (recorte) =>
      comLinhas(
        () => lerCargaERespostas(cliente),
        (linhas, lido) => relatorioDaRegiao(linhas, { ...lido, autor: linhas.eu }),
        recorte,
      ),
    lerRegioes: () => todas(cliente.from('regiao').select('id, nome').order('nome')),
  };
}
