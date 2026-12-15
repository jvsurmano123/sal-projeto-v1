import type { ContasDaPessoaSemEmail, SessoesDaPessoaSemEmail } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { criarContasDeAcessoSupabase } from './convitesSupabase.ts';

function atualizarSenhaNoAuth(cliente: ClienteDoServidor): ContasDaPessoaSemEmail['atualizarSenha'] {
  return async (usuarioId, senha) => {
    try {
      const { error } = await cliente.auth.admin.updateUserById(usuarioId, { password: senha });
      if (error === null) return sucesso(null);
      return falha(
        error.code === 'weak_password' ? { codigo: 'senha_fraca' as const } : { codigo: 'falha_no_servidor' as const },
      );
    } catch {
      return falha({ codigo: 'sem_conexao' as const });
    }
  };
}

function encerrarSessoesNoBanco(cliente: ClienteDoServidor): SessoesDaPessoaSemEmail['encerrarSessoes'] {
  return async (usuarioId) => {
    try {
      const { error } = await cliente.rpc('encerrar_sessoes_do_usuario', { p_usuario_id: usuarioId });
      if (error === null) return sucesso(null);
      return falha({ codigo: error.code === '' ? ('sem_conexao' as const) : ('falha_no_servidor' as const) });
    } catch {
      return falha({ codigo: 'sem_conexao' as const });
    }
  };
}

export function criarContasDaPessoaSemEmailSupabase(
  cliente: ClienteDoServidor,
  criarClienteDeLogin: Parameters<typeof criarContasDeAcessoSupabase>[1],
): ReturnType<typeof criarContasDeAcessoSupabase> & ContasDaPessoaSemEmail & SessoesDaPessoaSemEmail {
  return {
    ...criarContasDeAcessoSupabase(cliente, criarClienteDeLogin),
    atualizarSenha: atualizarSenhaNoAuth(cliente),
    encerrarSessoes: encerrarSessoesNoBanco(cliente),
  };
}
