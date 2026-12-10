import type {
  AnexoGuardadoNaResposta,
  DocumentoDeDespesasGerado,
  ExtratoDeDespesas,
  GeracaoDoDocumentoDeDespesas,
} from '@central/contratos';
import type { GeradorDeId, Relogio } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { criarArmazenamentoDosAnexos, type PedidoDeAnexo } from './adaptadores/anexosDoServidor.ts';
import type { ClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { mesNormalizado, rotuloDoMes } from './adaptadores/competencia.ts';
import {
  lerDocumentoDoExtrato,
  subirDocumentoDeDespesas,
  type PedidoDeDocumento,
} from './adaptadores/documentosDaDespesaSupabase.ts';
import {
  lerExtratoDoCliente,
  type EntradaDoExtrato,
  type ExtratoDaParte,
} from './adaptadores/extratoDoClienteSupabase.ts';
import {
  lerDespesasAprovadas,
  lerNomeDoCliente,
  lerNomeDoConsultor,
  lerNomesDasVisitas,
} from './adaptadores/leituraDasDespesasSupabase.ts';
import {
  agoraLegivel,
  destinoDaDespesa,
  linhaDoExtrato,
  linhaDoReembolso,
  somar,
} from './adaptadores/linhasDaDespesa.ts';
import {
  gerarPdfDasDespesas,
  type DocumentoDeDespesas,
  type LinhaDoDocumentoDeDespesas,
} from './adaptadores/pdfDasDespesas.ts';

export type FalhaDasDespesas = { readonly codigo: string };

export type EntradaDaDecisao = {
  readonly usuarioId: string;
  readonly chave: string;
  readonly despesaId: string;
  readonly decisao: 'aprovada' | 'recusada';
  readonly motivo: string | null;
};

export type EntradaDoEnvio = { readonly usuarioId: string; readonly chave: string; readonly competencia: string };

export type EntradaDoReembolso = { readonly usuarioId: string; readonly competencia: string };

export type DespesasDoServidor = {
  readonly guardarAnexo: (pedido: PedidoDeAnexo) => Promise<Resultado<AnexoGuardadoNaResposta, FalhaDasDespesas>>;
  readonly enviarMes: (entrada: EntradaDoEnvio) => Promise<Resultado<{ readonly mes: string }, FalhaDasDespesas>>;
  readonly decidir: (entrada: EntradaDaDecisao) => Promise<Resultado<{ readonly id: string }, FalhaDasDespesas>>;
  readonly gerarReembolso: (
    entrada: EntradaDoReembolso,
  ) => Promise<Resultado<DocumentoDeDespesasGerado, FalhaDasDespesas>>;
  readonly gerarExtrato: (
    entrada: EntradaDoExtrato,
  ) => Promise<Resultado<GeracaoDoDocumentoDeDespesas, FalhaDasDespesas>>;
  readonly lerExtrato: (entrada: EntradaDoExtrato) => Promise<Resultado<ExtratoDeDespesas, FalhaDasDespesas>>;
};

export type DependenciasDasDespesas = {
  readonly cliente: ClienteDoServidor;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

const CODIGO_DE_REGRA = '23514';
const CODIGO_SEM_PERMISSAO = '42501';
const CODIGO_SEM_REFERENCIA = '23503';

async function enviarMes(
  cliente: ClienteDoServidor,
  entrada: EntradaDoEnvio,
): Promise<Resultado<{ readonly mes: string }, FalhaDasDespesas>> {
  const mes = mesNormalizado(entrada.competencia);
  const { error } = await cliente.rpc('enviar_despesas_do_mes', {
    p_chave: entrada.chave,
    p_autor_id: entrada.usuarioId,
    p_mes: mes,
  });
  if (error === null) return sucesso({ mes });
  if (error.code === CODIGO_DE_REGRA) return falha({ codigo: 'nada_para_enviar' });
  if (error.code === CODIGO_SEM_PERMISSAO) return falha({ codigo: 'acao_fora_do_perfil' });
  return falha({ codigo: 'falha_no_servidor' });
}

async function decidir(
  cliente: ClienteDoServidor,
  entrada: EntradaDaDecisao,
): Promise<Resultado<{ readonly id: string }, FalhaDasDespesas>> {
  const { error } = await cliente.rpc('decidir_despesa', {
    p_chave: entrada.chave,
    p_decisor_id: entrada.usuarioId,
    p_despesa_id: entrada.despesaId,
    p_decisao: entrada.decisao,
    p_motivo: entrada.motivo,
  });
  if (error === null) return sucesso({ id: entrada.despesaId });
  if (error.code === CODIGO_SEM_PERMISSAO) return falha({ codigo: 'acao_fora_do_perfil' });
  if (error.code === CODIGO_SEM_REFERENCIA) return falha({ codigo: 'despesa_nao_encontrada' });
  if (error.code === CODIGO_DE_REGRA) return falha({ codigo: 'decisao_recusada' });
  return falha({ codigo: 'falha_no_servidor' });
}

async function nomesDoExtrato(
  cliente: ClienteDoServidor,
  partes: ReadonlyArray<ExtratoDaParte>,
): Promise<ReadonlyMap<string, string>> {
  const visitas = [...new Set(partes.flatMap((parte) => parte.visitaId ?? []))];
  return lerNomesDasVisitas(cliente, visitas);
}

function documentoDoReembolso(campos: {
  readonly mes: string;
  readonly consultor: string;
  readonly linhas: ReadonlyArray<LinhaDoDocumentoDeDespesas>;
  readonly geradoEm: string;
}): DocumentoDeDespesas {
  return {
    titulo: 'Relatório de reembolso',
    subtitulo: `${campos.consultor} · competência ${rotuloDoMes(campos.mes)}`,
    geradoEm: campos.geradoEm,
    linhas: campos.linhas,
    total: somar(campos.linhas),
    rodape:
      'Todas as despesas aprovadas do mês, repassadas ou absorvidas pela Máxima (D-980).\nAs recusadas ficam fora do reembolso.',
  };
}

function documentoDoExtrato(campos: {
  readonly mes: string;
  readonly cliente: string;
  readonly linhas: ReadonlyArray<LinhaDoDocumentoDeDespesas>;
  readonly geradoEm: string;
}): DocumentoDeDespesas {
  return {
    titulo: 'Extrato de despesas repassadas',
    subtitulo: `${campos.cliente} · competência ${rotuloDoMes(campos.mes)}`,
    geradoEm: campos.geradoEm,
    linhas: campos.linhas,
    total: somar(campos.linhas),
    rodape:
      'Só as partes repassadas ao cliente e aprovadas pelo gestor entram neste extrato (D-980).\nCobrança e contestação ficam fora do sistema.',
  };
}

function pedidoDeExtrato(mes: string, entrada: EntradaDoExtrato, pdf: Uint8Array): PedidoDeDocumento {
  return {
    tipo: 'extrato',
    competencia: mes,
    clienteId: entrada.clienteId,
    consultorId: null,
    geradoPor: entrada.usuarioId,
    pdf,
  };
}

async function gerarReembolso(
  dependencias: DependenciasDasDespesas,
  entrada: EntradaDoReembolso,
): Promise<Resultado<DocumentoDeDespesasGerado, FalhaDasDespesas>> {
  const mes = mesNormalizado(entrada.competencia);
  const despesas = await lerDespesasAprovadas(dependencias.cliente, entrada.usuarioId, mes);
  if (!despesas.ok) return despesas;
  if (despesas.valor.length === 0) return falha({ codigo: 'sem_despesa_aprovada' });
  const visitas = [...new Set(despesas.valor.flatMap((despesa) => despesa.visitaId ?? []))];
  const nomes = await lerNomesDasVisitas(dependencias.cliente, visitas);
  const consultor = await lerNomeDoConsultor(dependencias.cliente, entrada.usuarioId);
  const linhas = despesas.valor.map((despesa) => linhaDoReembolso(despesa, nomes));
  const documento = documentoDoReembolso({ mes, consultor, linhas, geradoEm: agoraLegivel(dependencias.relogio) });
  const pdf = await gerarPdfDasDespesas(documento);
  return subirDocumentoDeDespesas(dependencias.cliente, dependencias.ids, {
    tipo: 'reembolso',
    competencia: mes,
    clienteId: null,
    consultorId: entrada.usuarioId,
    geradoPor: entrada.usuarioId,
    pdf,
  });
}

async function avisarExtrato(
  cliente: ClienteDoServidor,
  entrada: { readonly clienteId: string; readonly documentoId: string; readonly competencia: string },
): Promise<void> {
  await cliente.rpc('avisar_extrato_disponivel', {
    p_cliente_id: entrada.clienteId,
    p_documento_id: entrada.documentoId,
    p_competencia: entrada.competencia,
  });
}

function linhasDoExtrato(
  partes: ReadonlyArray<ExtratoDaParte>,
  nomes: ReadonlyMap<string, string>,
): ReadonlyArray<LinhaDoDocumentoDeDespesas> {
  return partes.map((parte) => linhaDoExtrato(parte, nomes));
}

async function gerarExtrato(
  dependencias: DependenciasDasDespesas,
  entrada: EntradaDoExtrato,
): Promise<Resultado<GeracaoDoDocumentoDeDespesas, FalhaDasDespesas>> {
  const mes = mesNormalizado(entrada.competencia);
  const itens = await lerExtratoDoCliente(dependencias.cliente, { ...entrada, competencia: mes });
  if (!itens.ok) return itens;
  if (itens.valor.length === 0) return sucesso({ itens: [], documentoId: null });
  const cliente = await lerNomeDoCliente(dependencias.cliente, entrada.clienteId);
  const nomes = await nomesDoExtrato(dependencias.cliente, itens.valor);
  const linhas = linhasDoExtrato(itens.valor, nomes);
  const documento = documentoDoExtrato({ mes, cliente, linhas, geradoEm: agoraLegivel(dependencias.relogio) });
  const gerado = await subirDocumentoDeDespesas(
    dependencias.cliente,
    dependencias.ids,
    pedidoDeExtrato(mes, entrada, await gerarPdfDasDespesas(documento)),
  );
  if (gerado.ok) {
    await avisarExtrato(dependencias.cliente, {
      clienteId: entrada.clienteId,
      documentoId: gerado.valor.documentoId,
      competencia: mes,
    });
  }
  return gerado;
}

async function lerExtrato(
  cliente: ClienteDoServidor,
  entrada: EntradaDoExtrato,
): Promise<Resultado<ExtratoDeDespesas, FalhaDasDespesas>> {
  const mes = mesNormalizado(entrada.competencia);
  const itens = await lerExtratoDoCliente(cliente, { ...entrada, competencia: mes });
  if (!itens.ok) return itens;
  const nomes = await nomesDoExtrato(cliente, itens.valor);
  const documento = await lerDocumentoDoExtrato(cliente, { clienteId: entrada.clienteId, competencia: mes });
  if (!documento.ok) return documento;
  return sucesso({
    itens: itens.valor.map((item) => ({
      data: item.dia,
      visita: destinoDaDespesa(item.visitaId, nomes),
      categoria: item.categoria,
      valor: item.valor,
      fotoCaminho: item.fotoRef,
    })),
    documento: documento.valor,
  });
}

export function ligarDespesasDoServidor(dependencias: DependenciasDasDespesas): DespesasDoServidor {
  return {
    guardarAnexo: criarArmazenamentoDosAnexos(dependencias.cliente),
    enviarMes: (entrada) => enviarMes(dependencias.cliente, entrada),
    decidir: (entrada) => decidir(dependencias.cliente, entrada),
    gerarReembolso: (entrada) => gerarReembolso(dependencias, entrada),
    gerarExtrato: (entrada) => gerarExtrato(dependencias, entrada),
    lerExtrato: (entrada) => lerExtrato(dependencias.cliente, entrada),
  };
}
