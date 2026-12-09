import type { LeitorDoNps } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

async function podeLembrar(cliente: ClienteDoServidor, clienteId: string, inicio: string) {
  const fazendas = await cliente
    .from('fazenda')
    .select('id, criado_em')
    .eq('cliente_id', clienteId)
    .order('criado_em')
    .order('id');
  if (fazendas.error !== null) return falha(falhaDoSupabase(fazendas.status));
  const primeira = fazendas.data[0];
  if (primeira === undefined || !fazendas.data.some((fazenda) => fazenda.criado_em.slice(0, 10) < inicio)) {
    return sucesso(null);
  }
  const vinculos = await cliente
    .from('vinculo_fazenda')
    .select('usuario_id')
    .eq('papel_vinculo', 'dono_cliente')
    .in(
      'fazenda_id',
      fazendas.data.map((fazenda) => fazenda.id),
    );
  if (vinculos.error !== null) return falha(falhaDoSupabase(vinculos.status));
  const donos = [...new Set(vinculos.data.map((vinculo) => vinculo.usuario_id))];
  if (donos.length === 0) return sucesso(null);
  const usuarios = await cliente.from('usuario').select('id').eq('ativo', true).in('id', donos);
  if (usuarios.error !== null) return falha(falhaDoSupabase(usuarios.status));
  return sucesso(usuarios.data.length === 0 ? null : { primeiraFazendaId: primeira.id });
}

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
    podeLembrar: (clienteId, inicio) => podeLembrar(cliente, clienteId, inicio),
  };
}
