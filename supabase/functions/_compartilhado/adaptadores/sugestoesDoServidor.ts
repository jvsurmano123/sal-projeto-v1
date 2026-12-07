import type { SugestaoDecidida } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';

export type ErroDaSugestao =
  | { readonly codigo: 'sem_permissao' }
  | { readonly codigo: 'recusado'; readonly motivo: string }
  | { readonly codigo: 'falha_no_servidor' };

export type ComandoDeDecidirSugestaoNoServidor = {
  readonly sugestaoId: string;
  readonly decisao: 'aceita' | 'recusada';
  readonly motivo: string | null;
  readonly autorId: string;
};

export type ServidorDasSugestoes = {
  readonly decidir: (
    comando: ComandoDeDecidirSugestaoNoServidor,
  ) => Promise<Resultado<SugestaoDecidida, ErroDaSugestao>>;
};

function erroDaRpc(codigo: string | undefined): ErroDaSugestao {
  if (codigo === '42501') return { codigo: 'sem_permissao' };
  if (codigo === '23514' || codigo === 'P0002') return { codigo: 'recusado', motivo: 'sugestao_recusada' };
  return { codigo: 'falha_no_servidor' };
}

function decidir(cliente: ClienteDoServidor) {
  return async (comando: ComandoDeDecidirSugestaoNoServidor): Promise<Resultado<SugestaoDecidida, ErroDaSugestao>> => {
    const { sugestaoId, decisao, motivo, autorId } = comando;
    const resposta = await cliente.rpc('decidir_sugestao', {
      p_sugestao_id: sugestaoId,
      p_decisao: decisao,
      p_motivo: motivo ?? '',
      p_autor_id: autorId,
    });
    if (resposta.error !== null) return falha(erroDaRpc(resposta.error.code));
    return sucesso({ id: resposta.data.id, versao: resposta.data.versao });
  };
}

export function comporSugestoes(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasSugestoes {
  const cliente = criarClienteDoServidor(ambiente);
  return { decidir: decidir(cliente) };
}
