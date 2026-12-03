import type { Relogio } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ExemplosDaGestao } from '../../funcionalidades/gestao-regional/portas.ts';
import { aprovacoesDaRegiao, relatorioDaRegiao } from './aprovacoesERelatorioDaRegiao.ts';
import { capacidadeEMargemDaRegiao, distribuicaoDaRegiao, type LinhasDaCarga } from './cargaDaRegiao.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { diaDeHoje, lerLinhasDaRegiao } from './leitorDaRegiaoSupabase.ts';
import type { LinhasDoNucleo } from './consumoDoPan.ts';
import { nucleoDaRegiao } from './nucleoDaRegiao.ts';
import type { LinhasDaRegiao } from './regiaoDaGestao.ts';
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
    todas(cliente.from('contrato_valor').select('contrato_id, contrato_versao, mensalidade')),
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

function lerPedidos(cliente: ClienteSupabase) {
  return todas(
    cliente
      .from('pedido_de_aprovacao')
      .select('id, titulo, detalhe, solicitado_em, solicitante_id')
      .eq('tipo', 'entrega')
      .eq('situacao', 'pendente'),
  );
}

function leitorComLinhas(cliente: ClienteSupabase, relogio: Relogio) {
  return async <E, T>(
    extra: () => Promise<Resultado<E, Falha>>,
    montar: (linhas: LinhasDaRegiao, extra: E) => T,
  ): Promise<Resultado<T, Falha>> => {
    const [linhas, lido] = await Promise.all([lerLinhasDaRegiao(cliente, () => diaDeHoje(relogio)), extra()]);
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
  | 'lerNucleoDaRegiao'
  | 'lerAprovacoes'
  | 'lerCapacidadeEMargem'
  | 'lerSatisfacao'
  | 'lerDistribuicao'
  | 'lerRelatorioGerencial'
>;

export function criarLeitorDaGestaoRegionalSupabase(
  cliente: ClienteSupabase,
  relogio: Relogio,
): LeitoresDaGestaoRegional {
  const comLinhas = leitorComLinhas(cliente, relogio);
  return {
    lerNucleoDaRegiao: () => comLinhas(() => lerNucleo(cliente), nucleoDaRegiao),
    lerAprovacoes: () => comLinhas(() => lerPedidos(cliente), aprovacoesDaRegiao),
    lerCapacidadeEMargem: () => comLinhas(() => lerCarga(cliente), capacidadeEMargemDaRegiao),
    lerSatisfacao: () => comLinhas(() => lerRespostas(cliente), satisfacaoDaRegiao),
    lerDistribuicao: () => comLinhas(() => lerCarga(cliente), distribuicaoDaRegiao),
    lerRelatorioGerencial: () =>
      comLinhas(
        () => lerCargaERespostas(cliente),
        (linhas, lido) => relatorioDaRegiao(linhas, { ...lido, autor: linhas.eu }),
      ),
  };
}
