import type { LeitorDoNps } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

export function criarLeitorDoNpsSupabase(cliente: ClienteDoServidor): LeitorDoNps {
  return {
    temRespostaDoTrimestre: async (clienteId, trimestre) => {
      const { data, error, status } = await cliente
        .from('resposta_de_satisfacao')
        .select('id')
        .eq('cliente_id', clienteId)
        .eq('trimestre', trimestre)
        .limit(1);
      if (error !== null) return falha(falhaDoSupabase(status));
      return sucesso(data.length > 0);
    },
  };
}
