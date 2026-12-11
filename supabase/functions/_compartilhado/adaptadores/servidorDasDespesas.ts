import type { DocumentoDeDespesasGerado, ExtratoDeDespesas } from '@central/contratos';
import type { GeradorDeId, Relogio } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { criarArmazenamentoDosAnexos } from './anexosDoServidor.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { mesNormalizado, rotuloDoMes } from './competencia.ts';
import { lerDocumentoDoExtrato, subirDocumentoDeDespesas } from './documentosDaDespesaSupabase.ts';
import { gerarExtrato, gerarExtratosDaDespesaAprovada, nomesDoExtrato } from './extratoDasDespesas.ts';
import { lerExtratoDoCliente } from './extratoDoClienteSupabase.ts';
import { lerDespesasAprovadas, lerNomeDoConsultor, lerNomesDasVisitas } from './leituraDasDespesasSupabase.ts';
import { agoraLegivel, destinoDaDespesa, linhaDoReembolso, somar } from './linhasDaDespesa.ts';
import { gerarPdfDasDespesas, type DocumentoDeDespesas, type LinhaDoDocumentoDeDespesas } from './pdfDasDespesas.ts';

import type {
  DespesasDoServidor,
  EntradaDaDecisao,
  EntradaDoEnvio,
  EntradaDoExtrato,
  EntradaDoReembolso,
  FalhaDasDespesas,
} from '../despesasDoServidor.ts';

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
  dependencias: DependenciasDasDespesas,
  entrada: EntradaDaDecisao,
): Promise<Resultado<{ readonly id: string }, FalhaDasDespesas>> {
  const { error } = await dependencias.cliente.rpc('decidir_despesa', {
    p_chave: entrada.chave,
    p_decisor_id: entrada.usuarioId,
    p_despesa_id: entrada.despesaId,
    p_decisao: entrada.decisao,
    p_motivo: entrada.motivo ?? '',
  });
  if (error === null) {
    if (entrada.decisao === 'aprovada') {
      await gerarExtratosDaDespesaAprovada(dependencias, {
        despesaId: entrada.despesaId,
        decisorId: entrada.usuarioId,
      });
    }
    return sucesso({ id: entrada.despesaId });
  }
  if (error.code === CODIGO_SEM_PERMISSAO) return falha({ codigo: 'acao_fora_do_perfil' });
  if (error.code === CODIGO_SEM_REFERENCIA) return falha({ codigo: 'despesa_nao_encontrada' });
  if (error.code === CODIGO_DE_REGRA) return falha({ codigo: 'decisao_recusada' });
  return falha({ codigo: 'falha_no_servidor' });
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
    decidir: (entrada) => decidir(dependencias, entrada),
    gerarReembolso: (entrada) => gerarReembolso(dependencias, entrada),
    gerarExtrato: (entrada) => gerarExtrato(dependencias, entrada),
    lerExtrato: (entrada) => lerExtrato(dependencias.cliente, entrada),
  };
}
