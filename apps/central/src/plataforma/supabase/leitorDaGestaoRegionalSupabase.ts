import type { Relogio } from '@central/aplicacao';
import { sucesso, type Resultado } from '@central/dominio';
import type { ExemplosDaGestao, RecorteDaGestao } from '../../funcionalidades/gestao-regional/portas.ts';
import {
  aprovacoesDaRegiao,
  relatorioDaRegiao,
  type LinhaDaParteEnviada,
  type LinhaDoPedido,
  type LinhasDasDespesasDaRegiao,
} from './aprovacoesERelatorioDaRegiao.ts';
import {
  basesDasEntregasDaRegiao,
  lerLinhasDaBaseDasEntregas,
  type BaseDaEntregaDaRegiao,
  type PedidoDaEntregaComDocumento,
} from './baseDasEntregasDaRegiao.ts';
import { capacidadeEMargemDaRegiao, cargaDaRegiao, type LinhasDaCarga } from './cargaDaRegiao.ts';
import { distribuicaoDaRegiao } from './distribuicaoDaRegiao.ts';
import { equipeComCarga } from './equipeComCarga.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { diaDeHoje, lerLinhasDaRegiao } from './leitorDaRegiaoSupabase.ts';
import type { LinhasDoNucleo } from './consumoDoPan.ts';
import { nucleoDaRegiao } from './nucleoDaRegiao.ts';
import { equipeDaRegiao, type LinhasDaRegiao } from './regiaoDaGestao.ts';
import { lerCustoDoMes } from './custoDoMesSupabase.ts';
import { todas, type FalhaDaConsultaDaGestao as Falha } from './consultaDaGestao.ts';
import { todasAsLinhasDosValores } from './valoresDoContratoSupabase.ts';
import { satisfacaoDaRegiao, type LinhaDaResposta } from './satisfacaoDaRegiao.ts';

const BUCKET_DOS_ANEXOS = 'anexos';
const VALIDADE_DA_URL_EM_SEGUNDOS = 3600;

async function lerCarga(cliente: ClienteSupabase): Promise<Resultado<LinhasDaCarga, Falha>> {
  const [visitas, capacidades, contratos, valores] = await Promise.all([
    todas(cliente.from('visita').select('consultor_id, fazenda_id, dia, situacao, checkin_em, checkout_em')),
    todas(cliente.from('capacidade_do_consultor').select('usuario_id, horas_por_mes, vigente_desde')),
    todas(cliente.from('contrato').select('id, cliente_id, versao')),
    todasAsLinhasDosValores(cliente),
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

function consultoresDaMinhaRegiao(linhas: LinhasDaRegiao): ReadonlyArray<string> {
  const minhas = new Set(
    linhas.equipe
      .filter((linha) => linha.usuario_id === linhas.eu && linha.ativo && linha.papel === 'gestor')
      .map(({ regiao_id }) => regiao_id),
  );
  return linhas.equipe
    .filter(
      (linha) =>
        linha.ativo &&
        linha.papel === 'consultor' &&
        (minhas.size === 0 || (linha.regiao_id !== null && minhas.has(linha.regiao_id))),
    )
    .map(({ usuario_id }) => usuario_id);
}

async function urlDaFoto(cliente: ClienteSupabase, caminho: string): Promise<string | null> {
  const resposta = await cliente.storage.from(BUCKET_DOS_ANEXOS).createSignedUrl(caminho, VALIDADE_DA_URL_EM_SEGUNDOS);
  return resposta.error === null ? resposta.data.signedUrl : null;
}

async function fotosDasDespesas(
  cliente: ClienteSupabase,
  despesas: ReadonlyArray<{ readonly id: string; readonly foto_ref: string | null }>,
): Promise<LinhasDasDespesasDaRegiao['fotos']> {
  const fotos = await Promise.all(
    despesas.map(async ({ id, foto_ref }) => ({
      despesa_id: id,
      url: foto_ref === null ? null : await urlDaFoto(cliente, foto_ref),
    })),
  );
  return fotos.flatMap(({ despesa_id, url }) => (url === null ? [] : [{ despesa_id, url }]));
}

async function lerDespesasEnviadas(
  cliente: ClienteSupabase,
  linhas: LinhasDaRegiao,
): Promise<Resultado<LinhasDasDespesasDaRegiao, Falha>> {
  const consultores = consultoresDaMinhaRegiao(linhas);
  if (consultores.length === 0) return sucesso({ despesas: [], partes: [], visitas: [], fazendas: [], fotos: [] });
  const despesas = await todas(
    cliente
      .from('despesa_do_consultor')
      .select(
        'id, consultor_id, dia, categoria, km, valor, detalhe, foto_ref, visita_id, sem_comprovante, motivo_sem_comprovante, valor_por_km',
      )
      .in('consultor_id', consultores)
      .eq('situacao', 'enviada')
      .order('dia', { ascending: true }),
  );
  if (!despesas.ok) return despesas;
  const ids = despesas.valor.map(({ id }) => id);
  const partes =
    ids.length === 0
      ? sucesso<ReadonlyArray<LinhaDaParteEnviada>>([])
      : await todas<LinhaDaParteEnviada>(
          cliente.from('despesa_parte').select('despesa_id, cliente_id, valor, repassar').in('despesa_id', ids),
        );
  if (!partes.ok) return partes;
  const [visitas, fazendas, fotos] = await Promise.all([
    todas(cliente.from('visita').select('id, fazenda_id')),
    todas(cliente.from('fazenda').select('id, nome')),
    fotosDasDespesas(cliente, despesas.valor),
  ]);
  if (!visitas.ok) return visitas;
  if (!fazendas.ok) return fazendas;
  return sucesso({
    despesas: despesas.valor,
    partes: partes.valor,
    visitas: visitas.valor,
    fazendas: fazendas.valor,
    fotos,
  });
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
    lerAprovacoes: async (recorte) => {
      const linhas = await lerLinhasDaRegiao(cliente, () => diaDeHoje(relogio), recorte);
      if (!linhas.ok) return linhas;
      const [despesas, pedidos] = await Promise.all([lerDespesasEnviadas(cliente, linhas.valor), lerPedidos(cliente)]);
      if (!despesas.ok) return despesas;
      if (!pedidos.ok) return pedidos;
      return sucesso(aprovacoesDaRegiao(linhas.valor, pedidos.valor, despesas.valor));
    },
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
