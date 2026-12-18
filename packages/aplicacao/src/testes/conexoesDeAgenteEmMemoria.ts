import { falha, sucesso } from '@central/dominio';
import type { AppConectado, AppDeIa, AppsConectados, NivelDaSessaoDoApp, PedidosDeConexao } from '../acesso/portas.ts';

export const APP_DE_IA_EM_MEMORIA: AppDeIa = {
  id: '0190f3a2-7c4e-7a10-9b1d-0000000000b1',
  nome: 'Claude',
  site: 'https://claude.ai',
};

export const RETORNO_DO_APP_EM_MEMORIA = 'https://claude.ai/api/mcp/auth_callback';

export type OpcoesDasConexoesEmMemoria = {
  readonly nivel?: NivelDaSessaoDoApp;
  readonly jaAprovado?: boolean;
  readonly vencido?: boolean;
  readonly apps?: ReadonlyArray<AppConectado>;
};

export type EstadoDasConexoesEmMemoria = {
  readonly confirmadas: string[];
  readonly decisoes: Array<{ readonly autorizacaoId: string; readonly decisao: 'aprovar' | 'recusar' }>;
  readonly apps: AppConectado[];
};

function destino(decisao: 'aprovar' | 'recusar'): string {
  return decisao === 'aprovar'
    ? `${RETORNO_DO_APP_EM_MEMORIA}?code=codigo-em-memoria`
    : `${RETORNO_DO_APP_EM_MEMORIA}?error=access_denied`;
}

function criarPedidos(opcoes: OpcoesDasConexoesEmMemoria, estado: EstadoDasConexoesEmMemoria): PedidosDeConexao {
  return {
    nivelDaSessao: () => Promise.resolve(opcoes.nivel ?? 'aal1'),
    confirmarComSegundoFator: (autorizacaoId) => {
      if (opcoes.vencido === true) return Promise.resolve(falha({ codigo: 'pedido_vencido' }));
      estado.confirmadas.push(autorizacaoId);
      return Promise.resolve(sucesso(null));
    },
    lerPedido: () => {
      if (opcoes.vencido === true) return Promise.resolve(falha({ codigo: 'pedido_vencido' }));
      if (opcoes.jaAprovado === true)
        return Promise.resolve(sucesso({ tipo: 'ja_aprovado', destino: destino('aprovar') }));
      return Promise.resolve(
        sucesso({ tipo: 'perguntar', app: APP_DE_IA_EM_MEMORIA, retorno: RETORNO_DO_APP_EM_MEMORIA }),
      );
    },
    decidir: (autorizacaoId, decisao) => {
      estado.decisoes.push({ autorizacaoId, decisao });
      return Promise.resolve(sucesso(destino(decisao)));
    },
  };
}

function criarApps(estado: EstadoDasConexoesEmMemoria): AppsConectados {
  return {
    listar: () => Promise.resolve(sucesso([...estado.apps])),
    desligar: (appId) => {
      const posicao = estado.apps.findIndex((conectado) => conectado.app.id === appId);
      if (posicao >= 0) estado.apps.splice(posicao, 1);
      return Promise.resolve(sucesso(null));
    },
  };
}

export function criarConexoesDeAgenteEmMemoria(opcoes: OpcoesDasConexoesEmMemoria = {}) {
  const estado: EstadoDasConexoesEmMemoria = { confirmadas: [], decisoes: [], apps: [...(opcoes.apps ?? [])] };
  return { adaptadores: { pedidosDeConexao: criarPedidos(opcoes, estado), appsConectados: criarApps(estado) }, estado };
}
