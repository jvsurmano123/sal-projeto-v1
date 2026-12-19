import type { AppsConectados, FalhaDaConexaoDeAgente, PedidosDeConexao } from '@central/aplicacao';
import {
  esquemaDoDestinoNoAuth,
  esquemaDoPedidoDeConexaoNoAuth,
  esquemaDosAppsConectadosNoAuth,
  type EsquemaDeEntrada,
} from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

const STATUS_NAO_ENCONTRADO = 404;
const STATUS_NAO_AUTENTICADO = 401;
const ERRO_DO_PEDIDO_NAO_ENCONTRADO = 'P0002';
const ERRO_SEM_PERMISSAO = '42501';

type Resposta = { readonly data: unknown; readonly error: unknown };

function falhaDoAuth(erro: unknown): FalhaDaConexaoDeAgente {
  if (isAuthRetryableFetchError(erro)) return { codigo: 'sem_conexao' };
  if (isAuthApiError(erro) && erro.status === STATUS_NAO_ENCONTRADO) return { codigo: 'pedido_vencido' };
  if (isAuthApiError(erro) && erro.status === STATUS_NAO_AUTENTICADO) return { codigo: 'sem_sessao' };
  return { codigo: 'falha_no_servidor' };
}

function lerDoAuth<T>(esquema: EsquemaDeEntrada<T>, resposta: Resposta): Resultado<T, FalhaDaConexaoDeAgente> {
  if (resposta.error !== null) return falha(falhaDoAuth(resposta.error));
  const lido = esquema.safeParse(resposta.data);
  return lido.success ? sucesso(lido.data) : falha({ codigo: 'falha_no_servidor' });
}

function criarPedidosDeConexao(cliente: ClienteSupabase): PedidosDeConexao {
  return {
    nivelDaSessao: async () => {
      const { data } = await cliente.auth.mfa.getAuthenticatorAssuranceLevel();
      return data?.currentLevel === 'aal2' ? 'aal2' : 'aal1';
    },
    confirmarComSegundoFator: async (autorizacaoId) => {
      const { error, status } = await cliente.rpc('confirmar_conexao_de_agente', { p_autorizacao: autorizacaoId });
      if (error === null) return sucesso(null);
      if (error.code === ERRO_DO_PEDIDO_NAO_ENCONTRADO) return falha({ codigo: 'pedido_vencido' });
      if (error.code === ERRO_SEM_PERMISSAO) return falha({ codigo: 'segundo_fator_pendente' });
      return falha(falhaDaConsulta(status));
    },
    lerPedido: async (autorizacaoId) =>
      lerDoAuth(esquemaDoPedidoDeConexaoNoAuth, await cliente.auth.oauth.getAuthorizationDetails(autorizacaoId)),
    decidir: async (autorizacaoId, decisao) => {
      const opcoes = { skipBrowserRedirect: true };
      const resposta =
        decisao === 'aprovar'
          ? await cliente.auth.oauth.approveAuthorization(autorizacaoId, opcoes)
          : await cliente.auth.oauth.denyAuthorization(autorizacaoId, opcoes);
      return lerDoAuth(esquemaDoDestinoNoAuth, resposta);
    },
  };
}

function criarAppsConectados(cliente: ClienteSupabase): AppsConectados {
  return {
    listar: async () => lerDoAuth(esquemaDosAppsConectadosNoAuth, await cliente.auth.oauth.listGrants()),
    desligar: async (appId) => {
      const { error } = await cliente.auth.oauth.revokeGrant({ clientId: appId });
      return error === null ? sucesso(null) : falha(falhaDoAuth(error));
    },
  };
}

export function criarConexoesDeAgenteSupabase(cliente: ClienteSupabase) {
  return { pedidosDeConexao: criarPedidosDeConexao(cliente), appsConectados: criarAppsConectados(cliente) };
}
