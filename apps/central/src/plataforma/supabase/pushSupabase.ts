import { falha, sucesso } from '@central/dominio';
import type { ServidorDoPush } from '../push/avisoNoAparelho.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

export function criarServidorDoPushSupabase(cliente: ClienteSupabase): ServidorDoPush {
  return {
    registrar: async (inscricao) => {
      const { error, status } = await cliente.rpc('registrar_inscricao_de_push', {
        p_endpoint: inscricao.endpoint,
        p_p256dh: inscricao.p256dh,
        p_auth: inscricao.auth,
      });
      return error === null ? sucesso(null) : falha(falhaDaConsulta(status));
    },
    apagar: async (endpoint) => {
      const { error, status } = await cliente.rpc('apagar_inscricao_de_push', { p_endpoint: endpoint });
      return error === null ? sucesso(null) : falha(falhaDaConsulta(status));
    },
  };
}
