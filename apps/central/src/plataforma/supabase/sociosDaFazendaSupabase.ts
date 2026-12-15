import type { LeitorDaGestao } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

export function lerSociosDaFazenda(cliente: ClienteSupabase): NonNullable<LeitorDaGestao['lerSociosDaFazenda']> {
  return async (fazendaId) => {
    const fazenda = await cliente.from('fazenda').select('cliente_id').eq('id', fazendaId).maybeSingle();
    if (fazenda.error !== null) return falha(falhaDaConsulta(fazenda.status));
    if (fazenda.data === null) return sucesso([]);
    const socios = await cliente
      .from('socio_do_cliente')
      .select('usuario_id')
      .eq('cliente_id', fazenda.data.cliente_id)
      .not('usuario_id', 'is', null);
    if (socios.error !== null) return falha(falhaDaConsulta(socios.status));
    return sucesso(socios.data.flatMap(({ usuario_id }) => (usuario_id === null ? [] : [usuario_id])));
  };
}
