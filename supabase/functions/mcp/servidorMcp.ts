import { Server } from '@modelcontextprotocol/sdk/server';
import { falha, type Resultado } from '@central/dominio';
import { z } from 'zod';
import type { DependenciasDoAgente } from '../_compartilhado/agente.ts';
import { falhaNaFuncao, type FalhaNaFuncao, type TipoDeFalha } from '../_compartilhado/resposta.ts';
import { conteudoDoResultado, type ConteudoDoMcp } from './conteudo.ts';
import type { ContextoDoAgente, EsquemaJson, FerramentaDoAgente } from './ferramentas.ts';
import { uuidEm, type SessaoDoAgente } from './sessao.ts';

const NOME_DO_SERVIDOR = 'central-maxima';
const VERSAO_DO_SERVIDOR = '1.0.0';
const INSTRUCOES =
  'Central Máxima: gestão de fazendas de pecuária. Responda em português do Brasil. ' +
  'Cada ferramenta age em nome da pessoa conectada, com as permissões que ela tem no app. ' +
  'Use minhas_fazendas e buscar_na_central para achar os ids antes de consultar ou registrar algo.';

const MOTIVO_DA_FALHA: Readonly<Record<TipoDeFalha, string>> = {
  entrada_invalida: 'os dados enviados não batem com o esperado',
  nao_autenticado: 'a sessão não vale mais',
  sem_permissao: 'você não tem permissão para isso nesta fazenda',
  metodo_nao_permitido: 'a operação não é aceita',
  conflito_de_versao: 'alguém mudou isso antes; leia de novo e tente outra vez',
  regra: 'a regra de negócio não deixou',
  defeito: 'houve um defeito no servidor; tente de novo mais tarde',
};

const pedidoDaLista = z.object({
  method: z.literal('tools/list'),
  params: z.looseObject({ cursor: z.string().optional() }).optional(),
});

const pedidoDaChamada = z.object({
  method: z.literal('tools/call'),
  params: z.looseObject({ name: z.string(), arguments: z.record(z.string(), z.unknown()).optional() }),
});

type ResultadoDaFerramenta = {
  readonly content: Array<ConteudoDoMcp>;
  readonly isError?: boolean;
};

type FerramentaNoMcp = {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly inputSchema: EsquemaJson;
  readonly annotations: {
    readonly title: string;
    readonly readOnlyHint: boolean;
    readonly destructiveHint: boolean;
    readonly idempotentHint: boolean;
    readonly openWorldHint: boolean;
  };
};

export type Conexao = {
  readonly sessao: SessaoDoAgente;
  readonly contexto: ContextoDoAgente;
  readonly ferramentas: ReadonlyArray<FerramentaDoAgente>;
  readonly requisicaoId: string;
};

type Chamada = {
  readonly dependencias: DependenciasDoAgente;
  readonly conexao: Conexao;
  readonly nome: string;
  readonly argumentos: unknown;
};

export function mensagemDaFalha(falhaDaFerramenta: FalhaNaFuncao): string {
  const detalhes = falhaDaFerramenta.erros.map(({ codigo, campo, detalhe }) => {
    const noCampo = campo === undefined ? '' : ` (campo ${campo})`;
    return `- ${codigo}${noCampo}${detalhe === undefined ? '' : `: ${detalhe}`}`;
  });
  return [`Não foi feito: ${MOTIVO_DA_FALHA[falhaDaFerramenta.tipo]}.`, ...detalhes].join('\n');
}

function paraResultado(resultado: Resultado<unknown, FalhaNaFuncao>): ResultadoDaFerramenta {
  if (resultado.ok) return { content: [...conteudoDoResultado(resultado.valor)] };
  return { isError: true, content: [{ type: 'text', text: mensagemDaFalha(resultado.erro) }] };
}

function paraDescricao(ferramenta: FerramentaDoAgente): FerramentaNoMcp {
  return {
    name: ferramenta.nome,
    title: ferramenta.titulo,
    description: ferramenta.descricao,
    inputSchema: ferramenta.esquemaJson,
    annotations: {
      title: ferramenta.titulo,
      readOnlyHint: ferramenta.leitura,
      destructiveHint: ferramenta.destrutiva,
      idempotentHint: ferramenta.leitura,
      openWorldHint: false,
    },
  };
}

async function executar({ dependencias, conexao, nome, argumentos }: Chamada) {
  const ferramenta = conexao.ferramentas.find((candidata) => candidata.nome === nome);
  if (ferramenta === undefined) {
    return falha(falhaNaFuncao('sem_permissao', { codigo: 'ferramenta_indisponivel', detalhe: nome }));
  }
  try {
    return await ferramenta.executar(argumentos, conexao.contexto);
  } catch (erro) {
    await dependencias.rastrearErro
      .capturar(erro, { funcao: `mcp:${nome}`, requisicaoId: conexao.requisicaoId })
      .catch(() => undefined);
    return falha(falhaNaFuncao('defeito', { codigo: 'defeito_interno' }));
  }
}

async function registrarNoDiario(chamada: Chamada, resultado: Resultado<unknown, FalhaNaFuncao>): Promise<void> {
  const { dependencias, conexao } = chamada;
  try {
    await dependencias.registrarChamada({
      usuarioId: conexao.contexto.usuario.id,
      clienteOauthId: conexao.sessao.clienteOauthId,
      sessaoId: conexao.sessao.sessaoId,
      ferramenta: chamada.nome,
      fazendaId: uuidEm(chamada.argumentos, 'fazendaId') ?? null,
      requisicaoId: conexao.requisicaoId,
      resultado: resultado.ok ? 'ok' : resultado.erro.tipo,
    });
  } catch (erro) {
    conexao.contexto.log.relatarErro('chamada do agente fora do diário', { erroTipo: 'diario_do_agente' });
    await dependencias.rastrearErro
      .capturar(erro, { funcao: 'mcp:diario', requisicaoId: conexao.requisicaoId })
      .catch(() => undefined);
  }
}

export function criarServidorMcp(dependencias: DependenciasDoAgente, conexao: Conexao): Server {
  const servidor = new Server(
    { name: NOME_DO_SERVIDOR, version: VERSAO_DO_SERVIDOR, title: 'Central Máxima' },
    { capabilities: { tools: {} }, instructions: INSTRUCOES },
  );
  servidor.setRequestHandler(pedidoDaLista, () => ({ tools: conexao.ferramentas.map(paraDescricao) }));
  servidor.setRequestHandler(pedidoDaChamada, async (pedido) => {
    const chamada = { dependencias, conexao, nome: pedido.params.name, argumentos: pedido.params.arguments };
    const resultado = await executar(chamada);
    await registrarNoDiario(chamada, resultado);
    return paraResultado(resultado);
  });
  return servidor;
}
