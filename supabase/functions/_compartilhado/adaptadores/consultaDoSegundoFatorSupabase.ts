import { ErroInterno } from '@central/dominio';
import type { ConsultaDoSegundoFator } from '../autenticacao.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

export function criarConsultaDoSegundoFatorSupabase(cliente: ClienteDoServidor): ConsultaDoSegundoFator {
  return async (usuarioId) => {
    const { data, error } = await cliente.rpc('exige_segundo_fator', { p_usuario_id: usuarioId });
    if (error !== null) throw new ErroInterno(`falha ao consultar o segundo fator do usuário: ${error.code}`);
    return data;
  };
}
