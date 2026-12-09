import { errosDaEntradaInvalida, type EsquemaDeEntrada } from '@central/contratos';
import type { Resultado } from '@central/dominio';
import type { RastreadorDeErros } from '@central/aplicacao';
import { criarRegistrador, type EscritorDeLog, type Registrador } from './log.ts';
import { falhaNaFuncao, responderFalha, responderPreflight, responderSucesso, type FalhaNaFuncao } from './resposta.ts';

export type DefinicaoDaFuncaoPublica<Entrada, Saida> = {
  readonly nome: string;
  readonly entrada: EsquemaDeEntrada<Entrada>;
  readonly executar: (
    entrada: Entrada,
    log: Registrador,
    requisicao: Request,
  ) => Promise<Resultado<Saida, FalhaNaFuncao>>;
};

export type DependenciasDaFuncaoPublica = {
  readonly escreverLog: EscritorDeLog;
  readonly rastrearErro: RastreadorDeErros;
  readonly agoraEmMs: () => number;
  readonly novoIdDeRequisicao: () => string;
};

const PRIMEIRO_STATUS_DE_DEFEITO = 500;

async function lerCorpo(requisicao: Request): Promise<unknown> {
  try {
    const corpo: unknown = await requisicao.json();
    return corpo;
  } catch {
    return undefined;
  }
}

async function atender<Entrada, Saida>(
  definicao: DefinicaoDaFuncaoPublica<Entrada, Saida>,
  requisicao: Request,
  log: Registrador,
): Promise<Response> {
  if (requisicao.method !== 'POST') {
    return responderFalha(falhaNaFuncao('metodo_nao_permitido', { codigo: 'metodo_nao_permitido' }));
  }
  const validacao = definicao.entrada.safeParse(await lerCorpo(requisicao));
  if (!validacao.success) {
    return responderFalha({ tipo: 'entrada_invalida', erros: errosDaEntradaInvalida(validacao.error) });
  }
  const resultado = await definicao.executar(validacao.data, log, requisicao);
  return resultado.ok ? responderSucesso(resultado.valor) : responderFalha(resultado.erro);
}

export function criarManipuladorPublico<Entrada, Saida>(
  definicao: DefinicaoDaFuncaoPublica<Entrada, Saida>,
  dependencias: DependenciasDaFuncaoPublica,
) {
  return async (requisicao: Request): Promise<Response> => {
    if (requisicao.method === 'OPTIONS') return responderPreflight();
    const inicio = dependencias.agoraEmMs();
    const requisicaoId = dependencias.novoIdDeRequisicao();
    const log = criarRegistrador(dependencias.escreverLog, {
      funcao: definicao.nome,
      requisicaoId,
      origem: null,
      versaoApp: null,
      aparelhoId: null,
    });
    const resposta = await atender(definicao, requisicao, log).catch(async (erro: unknown) => {
      await dependencias.rastrearErro.capturar(erro, { funcao: definicao.nome, requisicaoId }).catch(() => undefined);
      return responderFalha(falhaNaFuncao('defeito', { codigo: 'defeito_interno' }));
    });
    const extras = { duracaoMs: Math.round(dependencias.agoraEmMs() - inicio), status: resposta.status };
    if (resposta.status >= PRIMEIRO_STATUS_DE_DEFEITO) log.relatarErro('requisição com defeito', extras);
    else log.informar('requisição atendida', extras);
    resposta.headers.set('x-requisicao-id', requisicaoId);
    return resposta;
  };
}
