import { errosDaEntradaInvalida, type EsquemaDeEntrada } from '@central/contratos';
import type { Resultado } from '@central/dominio';
import type { RastreadorDeErros } from '@central/aplicacao';
import { tokenDaRequisicao } from './autenticacao.ts';
import { criarRegistrador, type CamposDaRequisicao, type EscritorDeLog, type Registrador } from './log.ts';
import { falhaNaFuncao, responderFalha, responderPreflight, responderSucesso, type FalhaNaFuncao } from './resposta.ts';
import { hashDoSegredo } from './segredoDoAparelho.ts';

export type ContextoDaFuncaoSemUsuario = { readonly log: Registrador };

export type DefinicaoDaFuncaoSemUsuario<Entrada, Saida> = {
  readonly nome: string;
  readonly entrada: EsquemaDeEntrada<Entrada>;
  readonly executar: (
    entrada: Entrada,
    contexto: ContextoDaFuncaoSemUsuario,
  ) => Promise<Resultado<Saida, FalhaNaFuncao>>;
};

export type DependenciasDaFuncaoSemUsuario = {
  readonly chavesDeServico: ReadonlyArray<string>;
  readonly escreverLog: EscritorDeLog;
  readonly rastrearErro: RastreadorDeErros;
  readonly agoraEmMs: () => number;
  readonly novoIdDeRequisicao: () => string;
};

export type ManipuladorSemUsuario = (requisicao: Request) => Promise<Response>;

const PRIMEIRO_STATUS_DE_DEFEITO = 500;

async function lerCorpo(requisicao: Request): Promise<unknown> {
  try {
    return await requisicao.json();
  } catch {
    return undefined;
  }
}

async function conferirChaveDeServico(
  requisicao: Request,
  chavesDeServico: ReadonlyArray<string>,
): Promise<FalhaNaFuncao | null> {
  const token = tokenDaRequisicao(requisicao);
  if (token === undefined) return falhaNaFuncao('nao_autenticado', { codigo: 'nao_autenticado' });
  const [recebida, esperadas] = await Promise.all([
    hashDoSegredo(token),
    Promise.all(chavesDeServico.map((chave) => hashDoSegredo(chave))),
  ]);
  return esperadas.includes(recebida) ? null : falhaNaFuncao('sem_permissao', { codigo: 'sem_permissao' });
}

async function atender<Entrada, Saida>({
  definicao,
  requisicao,
  log,
  chavesDeServico,
}: {
  readonly definicao: DefinicaoDaFuncaoSemUsuario<Entrada, Saida>;
  readonly requisicao: Request;
  readonly log: Registrador;
  readonly chavesDeServico: ReadonlyArray<string>;
}): Promise<Response> {
  if (requisicao.method !== 'POST') {
    return responderFalha(falhaNaFuncao('metodo_nao_permitido', { codigo: 'metodo_nao_permitido' }));
  }
  const recusa = await conferirChaveDeServico(requisicao, chavesDeServico);
  if (recusa !== null) return responderFalha(recusa);
  const validacao = definicao.entrada.safeParse(await lerCorpo(requisicao));
  if (!validacao.success)
    return responderFalha({ tipo: 'entrada_invalida', erros: errosDaEntradaInvalida(validacao.error) });
  const resultado = await definicao.executar(validacao.data, { log });
  return resultado.ok ? responderSucesso(resultado.valor) : responderFalha(resultado.erro);
}

async function atenderSemDeixarEscapar<Entrada, Saida>({
  definicao,
  requisicao,
  log,
  dependencias,
  requisicaoId,
}: {
  readonly definicao: DefinicaoDaFuncaoSemUsuario<Entrada, Saida>;
  readonly requisicao: Request;
  readonly log: Registrador;
  readonly dependencias: DependenciasDaFuncaoSemUsuario;
  readonly requisicaoId: string;
}): Promise<Response> {
  try {
    return await atender({ definicao, requisicao, log, chavesDeServico: dependencias.chavesDeServico });
  } catch (erro) {
    await dependencias.rastrearErro.capturar(erro, { funcao: definicao.nome, requisicaoId }).catch(() => undefined);
    return responderFalha(falhaNaFuncao('defeito', { codigo: 'defeito_interno' }));
  }
}

function registrarConclusao({
  log,
  resposta,
  inicio,
  agoraEmMs,
}: {
  readonly log: Registrador;
  readonly resposta: Response;
  readonly inicio: number;
  readonly agoraEmMs: () => number;
}): void {
  const extras = { duracaoMs: Math.round(agoraEmMs() - inicio), status: resposta.status };
  if (resposta.status >= PRIMEIRO_STATUS_DE_DEFEITO) log.relatarErro('requisição com defeito', extras);
  else log.informar('requisição atendida', extras);
}

export function criarManipuladorSemUsuario<Entrada, Saida>(
  definicao: DefinicaoDaFuncaoSemUsuario<Entrada, Saida>,
  dependencias: DependenciasDaFuncaoSemUsuario,
): ManipuladorSemUsuario {
  return async (requisicao) => {
    if (requisicao.method === 'OPTIONS') return responderPreflight();
    const inicio = dependencias.agoraEmMs();
    const campos: CamposDaRequisicao = {
      funcao: definicao.nome,
      requisicaoId: dependencias.novoIdDeRequisicao(),
      origem: null,
      versaoApp: null,
      aparelhoId: null,
    };
    const log = criarRegistrador(dependencias.escreverLog, campos);
    const resposta = await atenderSemDeixarEscapar({
      definicao,
      requisicao,
      log,
      dependencias,
      requisicaoId: campos.requisicaoId,
    });
    registrarConclusao({ log, resposta, inicio, agoraEmMs: dependencias.agoraEmMs });
    resposta.headers.set('x-requisicao-id', campos.requisicaoId);
    return resposta;
  };
}
