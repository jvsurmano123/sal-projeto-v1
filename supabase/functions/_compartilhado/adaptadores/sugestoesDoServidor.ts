import { esquemaDaSugestaoDecidida, type SugestaoDecidida } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ComandoDeDecidirSugestaoNoServidor, ErroDaSugestao, ServidorDasSugestoes } from '../sugestoes.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';

function erroDaRpc(codigo: string | undefined): ErroDaSugestao {
  if (codigo === '42501') return { codigo: 'sem_permissao' };
  if (codigo === '23514' || codigo === 'P0002') return { codigo: 'recusado', motivo: 'sugestao_recusada' };
  return { codigo: 'falha_no_servidor' };
}

function decidir(cliente: ClienteDoServidor) {
  return async (comando: ComandoDeDecidirSugestaoNoServidor): Promise<Resultado<SugestaoDecidida, ErroDaSugestao>> => {
    const { sugestaoId, decisao, motivo, autorId } = comando;
    const { data, error } = await cliente.rpc('decidir_sugestao', {
      p_sugestao_id: sugestaoId,
      p_decisao: decisao,
      p_motivo: motivo ?? '',
      p_autor_id: autorId,
    });
    if (error !== null) return falha(erroDaRpc(error.code));
    const candidata: unknown = Array.isArray(data) ? data[0] : data;
    const validada = esquemaDaSugestaoDecidida.safeParse(candidata);
    return validada.success ? sucesso(validada.data) : falha({ codigo: 'falha_no_servidor' });
  };
}

export function comporSugestoes(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasSugestoes {
  const cliente = criarClienteDoServidor(ambiente);
  return { decidir: decidir(cliente) };
}
