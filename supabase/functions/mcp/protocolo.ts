import type { DependenciasDoAgente } from '../_compartilhado/agente.ts';
import { faltaOSegundoFator, tokenDaRequisicao, type UsuarioAutenticado } from '../_compartilhado/autenticacao.ts';
import { criarRegistrador, type Registrador } from '../_compartilhado/log.ts';
import type { FerramentaDoAgente } from './ferramentas.ts';
import {
  CAMINHO_DOS_METADADOS,
  comCabecalhos,
  defeito,
  desafio,
  recusa,
  responderMetadados,
  responderPreflight,
} from './respostas.ts';
import { criarServidorMcp, type Conexao } from './servidorMcp.ts';
import { sessaoDoAgente, type SessaoDoAgente } from './sessao.ts';
import { TransporteDeUmaRequisicao } from './transporte.ts';

export { sessaoDoAgente };

const STATUS_DEFEITO = 500;
const PRIMEIRO_STATUS_DE_RECUSA = 400;

type Catalogo = ReadonlyArray<FerramentaDoAgente>;

type Atendimento = { readonly resposta: Response; readonly log: Registrador; readonly erroTipo?: string };

type Pedido = {
  readonly dependencias: DependenciasDoAgente;
  readonly catalogo: Catalogo;
  readonly requisicao: Request;
  readonly requisicaoId: string;
  readonly log: Registrador;
};

type Identificada = { readonly token: string; readonly usuario: UsuarioAutenticado; readonly sessao: SessaoDoAgente };

async function identificar({ dependencias, requisicao }: Pedido): Promise<Identificada | Response> {
  const token = tokenDaRequisicao(requisicao);
  if (token === undefined) return desafio(dependencias.urlDoSupabase);
  const usuario = await dependencias.verificarSessao(token);
  if (usuario === undefined) {
    return desafio(dependencias.urlDoSupabase, { codigo: 'invalid_token', descricao: 'Sessao vencida ou invalida' });
  }
  const sessao = sessaoDoAgente(token);
  if (sessao === undefined) {
    return recusa('token_sem_app', 'Conecte o app de IA pelo OAuth da Central; a sessão do app não vale aqui.');
  }
  return { token, usuario, sessao };
}

async function liberar(dependencias: DependenciasDoAgente, identificada: Identificada) {
  const { token, usuario } = identificada;
  if (!(await dependencias.pessoaAtiva(usuario.id))) {
    return recusa('pessoa_desativada', 'Esta pessoa não tem mais acesso à Central.');
  }
  if (!(await faltaOSegundoFator(usuario, dependencias.exigeSegundoFator))) return usuario;
  if (await dependencias.vincularSessao(token)) return { ...usuario, nivelDaSessao: 'aal2' as const };
  return desafio(dependencias.urlDoSupabase, {
    codigo: 'invalid_token',
    descricao: 'Conecte o app de IA de novo e confirme o codigo do autenticador',
  });
}

async function conectar(pedido: Pedido): Promise<Conexao | Response> {
  const { dependencias, catalogo, requisicaoId } = pedido;
  const identificada = await identificar(pedido);
  if (identificada instanceof Response) return identificada;
  const usuario = await liberar(dependencias, identificada);
  if (usuario instanceof Response) return usuario;
  const autor = await dependencias.lerUsuarioParaAutorizar(usuario.id);
  return {
    sessao: identificada.sessao,
    requisicaoId,
    ferramentas: catalogo.filter((ferramenta) => ferramenta.visivel(autor)),
    contexto: {
      usuario,
      autor,
      token: identificada.token,
      log: pedido.log.com({ usuarioId: usuario.id }),
      gerarId: dependencias.gerarId,
    },
  };
}

async function atender(pedido: Pedido): Promise<Atendimento> {
  const conexao = await conectar(pedido);
  if (conexao instanceof Response) return { resposta: conexao, log: pedido.log };
  const servidor = criarServidorMcp(pedido.dependencias, conexao);
  const transporte = new TransporteDeUmaRequisicao();
  await servidor.connect(transporte);
  try {
    return { resposta: await transporte.atender(pedido.requisicao), log: conexao.contexto.log };
  } finally {
    await servidor.close();
  }
}

async function atenderSemDeixarEscapar(pedido: Pedido): Promise<Atendimento> {
  try {
    return await atender(pedido);
  } catch (erro) {
    await pedido.dependencias.rastrearErro
      .capturar(erro, { funcao: 'mcp', requisicaoId: pedido.requisicaoId })
      .catch(() => undefined);
    return { resposta: defeito(), log: pedido.log, erroTipo: erro instanceof Error ? erro.name : typeof erro };
  }
}

function registrarConclusao({ resposta, log, erroTipo }: Atendimento, duracaoMs: number): void {
  const extras = { duracaoMs, status: resposta.status, ...(erroTipo === undefined ? {} : { erroTipo }) };
  if (resposta.status >= STATUS_DEFEITO) log.relatarErro('requisição do agente com defeito', extras);
  else if (resposta.status >= PRIMEIRO_STATUS_DE_RECUSA) log.avisar('requisição do agente recusada', extras);
  else log.informar('requisição do agente atendida', extras);
}

export function criarManipuladorDoMcp(
  dependencias: DependenciasDoAgente,
  catalogo: Catalogo,
): (requisicao: Request) => Promise<Response> {
  return async (requisicao) => {
    if (requisicao.method === 'OPTIONS') return responderPreflight();
    if (new URL(requisicao.url).pathname.endsWith(CAMINHO_DOS_METADADOS)) {
      return responderMetadados(requisicao, dependencias.urlDoSupabase);
    }
    const inicio = dependencias.agoraEmMs();
    const requisicaoId = dependencias.novoIdDeRequisicao();
    const campos = { funcao: 'mcp', requisicaoId, origem: 'agente', versaoApp: null, aparelhoId: null };
    const log = criarRegistrador(dependencias.escreverLog, campos);
    const atendimento = await atenderSemDeixarEscapar({ dependencias, catalogo, requisicao, requisicaoId, log });
    registrarConclusao(atendimento, Math.round(dependencias.agoraEmMs() - inicio));
    return comCabecalhos(atendimento.resposta, requisicaoId);
  };
}
