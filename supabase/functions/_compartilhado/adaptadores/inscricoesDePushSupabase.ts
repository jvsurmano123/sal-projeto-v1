import type { InscricaoDePush, RepositorioDasInscricoesDePush } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { z } from 'zod';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const linhaDaInscricao = z.object({
  id: z.string(),
  endpoint: z.string(),
  chave_p256dh: z.string(),
  chave_auth: z.string(),
});

function inscricaoDaLinha(linha: z.infer<typeof linhaDaInscricao>): InscricaoDePush {
  return { id: linha.id, endpoint: linha.endpoint, chaveP256dh: linha.chave_p256dh, chaveAuth: linha.chave_auth };
}

export function criarInscricoesDePushSupabase(cliente: ClienteDoServidor): RepositorioDasInscricoesDePush {
  return {
    lerDaPessoa: async (usuarioId) => {
      const resposta = await cliente
        .from('inscricao_de_push')
        .select('id, endpoint, chave_p256dh, chave_auth, usuario:usuario_id!inner(ativo)')
        .eq('usuario_id', usuarioId)
        .eq('usuario.ativo', true)
        .order('atualizado_em', { ascending: false });
      if (resposta.error !== null) return falha(falhaDoSupabase(resposta.status));
      const linhas: unknown[] = Array.isArray(resposta.data) ? resposta.data : [];
      return sucesso(linhas.map((linha) => inscricaoDaLinha(linhaDaInscricao.parse(linha))));
    },
    apagar: async (inscricaoId) => {
      const resposta = await cliente.from('inscricao_de_push').delete().eq('id', inscricaoId);
      return resposta.error === null ? sucesso(null) : falha(falhaDoSupabase(resposta.status));
    },
  };
}
