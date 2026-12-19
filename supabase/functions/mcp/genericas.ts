import {
  esquemaDaFuncaoNoOpenApi,
  esquemaDeChamarFuncaoDoBanco,
  esquemaDeConsultarDados,
  esquemaDeListarDados,
  type OpenApiDoBanco,
} from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { FalhaDoBanco, LeiturasDoAgente, RespostaDoBanco } from '../_compartilhado/agente.ts';
import { falhaNaFuncao, type FalhaNaFuncao, type TipoDeFalha } from '../_compartilhado/resposta.ts';
import { criarFerramenta, visivelPara, type FerramentaDoAgente } from './ferramentas.ts';

const PREFIXO_DA_RPC = '/rpc/';
const PRIMEIRO_STATUS_DE_DEFEITO = 500;

type Campo = { readonly nome: string; readonly tipo: string };

type Propriedade = { readonly type?: string | undefined; readonly format?: string | undefined };

function tipoDoCampo(propriedade: Propriedade): string {
  return propriedade.format ?? propriedade.type ?? 'desconhecido';
}

function camposDe(propriedades: Readonly<Record<string, Propriedade>>): ReadonlyArray<Campo> {
  return Object.entries(propriedades).map(([nome, propriedade]) => ({ nome, tipo: tipoDoCampo(propriedade) }));
}

function parametrosDaFuncao(operacao: unknown): ReadonlyArray<Campo> {
  const lida = esquemaDaFuncaoNoOpenApi.safeParse(operacao);
  if (!lida.success) return [];
  return (lida.data.post?.parameters ?? []).flatMap((parametro) => camposDe(parametro.schema?.properties ?? {}));
}

function lerDescricao(openApi: OpenApiDoBanco) {
  const tabelas = Object.entries(openApi.definitions).map(([nome, definicao]) => ({
    nome,
    colunas: camposDe(definicao.properties),
  }));
  const funcoes = Object.entries(openApi.paths)
    .filter(([caminho]) => caminho.startsWith(PREFIXO_DA_RPC))
    .map(([caminho, operacao]) => ({
      nome: caminho.slice(PREFIXO_DA_RPC.length),
      parametros: parametrosDaFuncao(operacao),
    }));
  return { tabelas, funcoes };
}

export function nomesNoBanco(openApi: OpenApiDoBanco) {
  const { tabelas, funcoes } = lerDescricao(openApi);
  return {
    tabelas: tabelas.map(({ nome }) => nome),
    funcoes: funcoes.map(({ nome }) => nome),
    dica: 'Chame listar_dados com um filtro para ver as colunas das tabelas e os parâmetros das funções.',
  };
}

export function detalhesNoBanco(openApi: OpenApiDoBanco, filtro: string) {
  const { tabelas, funcoes } = lerDescricao(openApi);
  const procurado = filtro.toLowerCase();
  return {
    tabelas: tabelas.filter(({ nome }) => nome.includes(procurado)),
    funcoes: funcoes.filter(({ nome }) => nome.includes(procurado)),
  };
}

export function resumirOpenApi(openApi: OpenApiDoBanco, filtro: string | undefined) {
  return filtro === undefined ? nomesNoBanco(openApi) : detalhesNoBanco(openApi, filtro);
}

function tipoDaFalhaDoBanco(status: number): TipoDeFalha {
  if (status >= PRIMEIRO_STATUS_DE_DEFEITO) return 'defeito';
  if (status === 401 || status === 403) return 'sem_permissao';
  if (status === 409) return 'conflito_de_versao';
  return 'regra';
}

export function respostaDaFerramenta(resposta: RespostaDoBanco): Resultado<unknown, FalhaNaFuncao> {
  if (resposta.ok) return sucesso(resposta.valor);
  const { status, mensagem }: FalhaDoBanco = resposta.erro;
  return falha(
    falhaNaFuncao(tipoDaFalhaDoBanco(status), {
      codigo: 'banco_recusou',
      detalhe: `${String(status)} ${mensagem}`.trim(),
    }),
  );
}

function listarDados(leituras: LeiturasDoAgente): FerramentaDoAgente {
  return criarFerramenta(
    {
      nome: 'listar_dados',
      titulo: 'Listar os dados da Central',
      descricao:
        'Lista as tabelas, visões e funções do banco da Central. Use antes de consultar_dados ou chamar_funcao_do_banco.',
      leitura: true,
      visivel: visivelPara.todos,
    },
    esquemaDeListarDados,
    async ({ filtro }) => sucesso(resumirOpenApi(await leituras.lerOpenApi(), filtro)),
  );
}

function consultarDados(leituras: LeiturasDoAgente): FerramentaDoAgente {
  return criarFerramenta(
    {
      nome: 'consultar_dados',
      titulo: 'Consultar dados',
      descricao:
        'Lê qualquer tabela ou visão da Central com filtros, ordem e paginação. Só vem o que a pessoa conectada pode ver no app.',
      leitura: true,
      visivel: visivelPara.todos,
    },
    esquemaDeConsultarDados,
    async (pedido, { token }) => respostaDaFerramenta(await leituras.consultar(token, pedido)),
  );
}

function chamarFuncaoDoBanco(leituras: LeiturasDoAgente): FerramentaDoAgente {
  return criarFerramenta(
    {
      nome: 'chamar_funcao_do_banco',
      titulo: 'Chamar função do banco',
      descricao:
        'Chama uma função (RPC) da Central com os argumentos pelo nome, com as permissões da pessoa conectada. Serve para leituras prontas, como painéis, pacotes e indicadores.',
      destrutiva: true,
      visivel: visivelPara.todos,
    },
    esquemaDeChamarFuncaoDoBanco,
    async (pedido, { token }) => respostaDaFerramenta(await leituras.chamarFuncao(token, pedido)),
  );
}

export function ferramentasGenericas(leituras: LeiturasDoAgente): ReadonlyArray<FerramentaDoAgente> {
  return [listarDados(leituras), consultarDados(leituras), chamarFuncaoDoBanco(leituras)];
}
