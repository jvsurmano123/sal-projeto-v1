import { ErroInterno } from '@central/dominio';
import type { ConsultaDaPessoaAtiva } from '../autenticacao.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

export function criarConsultaDaPessoaAtivaSupabase(cliente: ClienteDoServidor): ConsultaDaPessoaAtiva {
  return async (usuarioId) => {
    const { data, error } = await cliente.rpc('pessoa_ativa', { p_usuario_id: usuarioId });
    if (error !== null) throw new ErroInterno(`falha ao consultar se a pessoa está ativa: ${error.code}`);
    return data;
  };
}
