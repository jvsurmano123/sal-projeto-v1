import type { LeitorDoNps } from '@central/aplicacao';
import { criarFuso, ErroInterno, falha, paraInstante, sucesso, type ClienteDoNps } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

function fazendasDoCliente(
  fazendas: ReadonlyArray<{ readonly id: string; readonly criado_em: string; readonly fuso: string }>,
): ClienteDoNps['fazendas'] {
  return fazendas.map((fazenda) => {
    const fuso = criarFuso(fazenda.fuso);
    if (!fuso.ok) throw new ErroInterno(`fazenda com fuso inválido: ${fazenda.fuso}`);
    return {
      id: fazenda.id,
      criadoEm: paraInstante(Date.parse(fazenda.criado_em)),
      fuso: fuso.valor,
    };
  });
}

async function contarDonosAtivos(cliente: ClienteDoServidor, fazendas: ReadonlyArray<string>) {
  const vinculos = await cliente
    .from('vinculo_fazenda')
    .select('usuario_id')
    .eq('papel_vinculo', 'dono_cliente')
    .in('fazenda_id', fazendas);
  if (vinculos.error !== null) return falha(falhaDoSupabase(vinculos.status));
  const donos = [...new Set(vinculos.data.map((vinculo) => vinculo.usuario_id))];
  if (donos.length === 0) return sucesso(0);
  const usuarios = await cliente.from('usuario').select('id').eq('ativo', true).in('id', donos);
  if (usuarios.error !== null) return falha(falhaDoSupabase(usuarios.status));
  return sucesso(usuarios.data.length);
}

async function lerCliente(cliente: ClienteDoServidor, clienteId: string) {
  const fazendas = await cliente
    .from('fazenda')
    .select('id, criado_em, fuso')
    .eq('cliente_id', clienteId)
    .order('criado_em')
    .order('id');
  if (fazendas.error !== null) return falha(falhaDoSupabase(fazendas.status));
  const primeira = fazendas.data[0];
  if (primeira === undefined) return sucesso(null);
  const ativos = await contarDonosAtivos(
    cliente,
    fazendas.data.map((fazenda) => fazenda.id),
  );
  if (!ativos.ok) return ativos;
  return sucesso({
    primeiraFazendaId: primeira.id,
    fazendas: fazendasDoCliente(fazendas.data),
    donosAtivos: ativos.valor,
  });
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
    lerCliente: (clienteId) => lerCliente(cliente, clienteId),
  };
}
