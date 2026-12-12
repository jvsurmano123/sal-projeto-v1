import { falha, sucesso } from '@central/dominio';
import type { LeitorDaAjuda } from '../../funcionalidades/ajuda-da-tela/portas.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { lerPopsVigentes } from './popsVigentesSupabase.ts';

export function criarLeitorDaAjudaSupabase(cliente: ClienteSupabase): LeitorDaAjuda {
  return {
    lerPopsPublicados: async () => {
      const lidos = await lerPopsVigentes(cliente);
      if (!lidos.ok) return falha({ codigo: lidos.erro.codigo });
      return sucesso(lidos.valor ?? { versao: null, pops: [] });
    },
  };
}
