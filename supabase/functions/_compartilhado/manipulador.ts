import { errosDaEntradaInvalida, type EsquemaDeEntrada } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { RastreadorDeErros } from '@central/aplicacao';
import {
  faltaOSegundoFator,
  tokenDaRequisicao,
  type ConsultaDaPessoaAtiva,
  type ConsultaDoSegundoFator,
  type UsuarioAutenticado,
  type VerificadorDeSessao,
} from './autenticacao.ts';
import { criarRegistrador, type CamposDaRequisicao, type EscritorDeLog, type Registrador } from './log.ts';
import { falhaNaFuncao, responderFalha, responderPreflight, responderSucesso, type FalhaNaFuncao } from './resposta.ts';

export type ContextoDaRequisicao = {
  readonly usuario: UsuarioAutenticado;
  readonly log: Registrador;
  readonly token?: string;
};

export type ExecutarFuncao<Entrada, Saida> = (
  entrada: Entrada,
  contexto: ContextoDaRequisicao,
) => Promise<Resultado<Saida, FalhaNaFuncao>>;

export type DefinicaoDaFuncao<Entrada, Saida> = {
  readonly nome: string;
  readonly entrada: EsquemaDeEntrada<Entrada>;
  readonly executar: ExecutarFuncao<Entrada, Saida>;
};

export type DependenciasDaFuncao = {
  readonly verificarSessao: VerificadorDeSessao;
  readonly exigeSegundoFator: ConsultaDoSegundoFator;
  readonly pessoaAtiva: ConsultaDaPessoaAtiva;
  readonly escreverLog: EscritorDeLog;
  readonly rastrearErro: RastreadorDeErros;
  readonly agoraEmMs: () => number;
  readonly novoIdDeRequisicao: () => string;
};

export type ManipuladorDaFuncao = (requisicao: Request) => Promise<Response>;

type Chegada = { readonly requisicao: Request; readonly log: Registrador };

type Execucao<Entrada, Saida> = {
  readonly definicao: DefinicaoDaFuncao<Entrada, Saida>;
  readonly dependencias: DependenciasDaFuncao;
  readonly requisicaoId: string;
};

type Atendimento = { readonly resposta: Response; readonly log: Registrador; readonly erroTipo?: string };

const CABECALHO_DO_ID_DA_REQUISICAO = 'x-requisicao-id';
const TAMANHO_MAXIMO_DE_CABECALHO_NO_LOG = 100;
const PRIMEIRO_STATUS_DE_DEFEITO = 500;
const PRIMEIRO_STATUS_DE_RECUSA = 400;

export function criarManipulador<Entrada, Saida>(
  definicao: DefinicaoDaFuncao<Entrada, Saida>,
  dependencias: DependenciasDaFuncao,
): ManipuladorDaFuncao {
  return async (requisicao) => {
    if (requisicao.method === 'OPTIONS') return responderPreflight();
    const inicio = dependencias.agoraEmMs();
    const campos = camposDaRequisicao(definicao.nome, requisicao, dependencias.novoIdDeRequisicao());
    const log = criarRegistrador(dependencias.escreverLog, campos);
    const execucao: Execucao<Entrada, Saida> = { definicao, dependencias, requisicaoId: campos.requisicaoId };
    const atendimento = await atenderSemDeixarEscapar(execucao, { requisicao, log });
    registrarConclusao(atendimento, Math.round(dependencias.agoraEmMs() - inicio));
    atendimento.resposta.headers.set(CABECALHO_DO_ID_DA_REQUISICAO, campos.requisicaoId);
    return atendimento.resposta;
  };
}

async function atenderSemDeixarEscapar<Entrada, Saida>(
  execucao: Execucao<Entrada, Saida>,
  chegada: Chegada,
): Promise<Atendimento> {
  try {
    return await atender(execucao, chegada);
  } catch (erro) {
    await relatarDefeito(execucao, erro);
    const resposta = responderFalha(falhaNaFuncao('defeito', { codigo: 'defeito_interno' }));
    return { resposta, log: chegada.log, erroTipo: tipoDoErro(erro) };
  }
}

async function recusaDoAcesso(
  usuario: UsuarioAutenticado,
  dependencias: DependenciasDaFuncao,
): Promise<FalhaNaFuncao | null> {
  if (!(await dependencias.pessoaAtiva(usuario.id)))
    return falhaNaFuncao('sem_permissao', { codigo: 'pessoa_desativada' });
  if (await faltaOSegundoFator(usuario, dependencias.exigeSegundoFator))
    return falhaNaFuncao('sem_permissao', { codigo: 'segundo_fator_pendente' });
  return null;
}

async function atender<Entrada, Saida>(
  execucao: Execucao<Entrada, Saida>,
  { requisicao, log }: Chegada,
): Promise<Atendimento> {
  const { definicao, dependencias } = execucao;
  if (requisicao.method !== 'POST') {
    return { resposta: responderFalha(falhaNaFuncao('metodo_nao_permitido', { codigo: 'metodo_nao_permitido' })), log };
  }
  const usuario = await autenticar(requisicao, dependencias.verificarSessao);
  if (!usuario)
    return { resposta: responderFalha(falhaNaFuncao('nao_autenticado', { codigo: 'nao_autenticado' })), log };
  const logDoUsuario = log.com({ usuarioId: usuario.id });
  const recusa = await recusaDoAcesso(usuario, dependencias);
  if (recusa !== null) return { resposta: responderFalha(recusa), log: logDoUsuario };
  const entrada = await lerEntrada(requisicao, definicao.entrada);
  if (!entrada.ok) return { resposta: responderFalha(entrada.erro), log: logDoUsuario };
  const token = tokenDaRequisicao(requisicao);
  const resultado = await definicao.executar(entrada.valor, {
    usuario,
    log: logDoUsuario,
    ...(token === undefined ? {} : { token }),
  });
  await relatarDefeitoDoResultado(execucao, resultado);
  const resposta = resultado.ok ? responderSucesso(resultado.valor) : responderFalha(resultado.erro);
  return { resposta, log: logDoUsuario };
}

async function relatarDefeitoDoResultado<Entrada, Saida>(
  execucao: Execucao<Entrada, Saida>,
  resultado: Resultado<Saida, FalhaNaFuncao>,
): Promise<void> {
  if (resultado.ok || resultado.erro.tipo !== 'defeito') return;
  await relatarDefeito(execucao, new Error(resultado.erro.erros[0].codigo));
}

async function relatarDefeito<Entrada, Saida>(execucao: Execucao<Entrada, Saida>, erro: unknown): Promise<void> {
  await execucao.dependencias.rastrearErro
    .capturar(erro, { funcao: execucao.definicao.nome, requisicaoId: execucao.requisicaoId })
    .catch(() => undefined);
}

async function autenticar(
  requisicao: Request,
  verificarSessao: VerificadorDeSessao,
): Promise<UsuarioAutenticado | undefined> {
  const token = tokenDaRequisicao(requisicao);
  return token ? verificarSessao(token) : undefined;
}

async function lerEntrada<Entrada>(
  requisicao: Request,
  esquema: EsquemaDeEntrada<Entrada>,
): Promise<Resultado<Entrada, FalhaNaFuncao>> {
  const corpo = await lerJson(requisicao);
  if (!corpo.ok) return falha(falhaNaFuncao('entrada_invalida', { codigo: 'corpo_invalido' }));
  const validacao = esquema.safeParse(corpo.valor);
  return validacao.success
    ? sucesso(validacao.data)
    : falha({ tipo: 'entrada_invalida', erros: errosDaEntradaInvalida(validacao.error) });
}

async function lerJson(requisicao: Request): Promise<Resultado<unknown, 'corpo_invalido'>> {
  try {
    const corpo: unknown = await requisicao.json();
    return sucesso(corpo);
  } catch {
    return falha('corpo_invalido');
  }
}

function camposDaRequisicao(funcao: string, requisicao: Request, requisicaoId: string): CamposDaRequisicao {
  return {
    funcao,
    requisicaoId,
    origem: cabecalhoParaLog(requisicao, 'x-central-origem'),
    versaoApp: cabecalhoParaLog(requisicao, 'x-central-versao-app'),
    aparelhoId: cabecalhoParaLog(requisicao, 'x-central-aparelho-id'),
  };
}

function cabecalhoParaLog(requisicao: Request, nome: string): string | null {
  const valor = requisicao.headers.get(nome)?.trim();
  return valor && valor.length <= TAMANHO_MAXIMO_DE_CABECALHO_NO_LOG ? valor : null;
}

function registrarConclusao({ resposta, log, erroTipo }: Atendimento, duracaoMs: number): void {
  const extras = { duracaoMs, status: resposta.status, ...(erroTipo ? { erroTipo } : {}) };
  if (resposta.status >= PRIMEIRO_STATUS_DE_DEFEITO) log.relatarErro('requisição com defeito', extras);
  else if (resposta.status >= PRIMEIRO_STATUS_DE_RECUSA) log.avisar('requisição recusada', extras);
  else log.informar('requisição atendida', extras);
}

function tipoDoErro(erro: unknown): string {
  return erro instanceof Error ? erro.name : typeof erro;
}
