import { falha, sucesso } from '@central/dominio';
import type { ServidorDaCapacidadeECustoHora } from '../capacidadeECustoHora.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';

const CODIGO_DA_FALHA: Readonly<Partial<Record<string, string>>> = {
  '42501': 'acao_fora_do_papel_na_equipe',
  '23505': 'chave_reutilizada',
  '23514': 'regra_recusada',
  '23503': 'regra_recusada',
};

const FUNCAO_DO_TIPO = {
  capacidade: 'guardar_capacidade_do_consultor',
  custo_hora: 'guardar_custo_hora_do_consultor',
} as const;

export function criarDefinicaoDaCapacidadeECustoHoraSupabase(
  cliente: ClienteDoServidor,
): ServidorDaCapacidadeECustoHora['definir'] {
  return async (definicao) => {
    const { error, status } = await cliente.rpc(FUNCAO_DO_TIPO[definicao.tipo], {
      p_chave: definicao.chave,
      p_autor_id: definicao.autorId,
      p_usuario_id: definicao.consultorId,
      p_valor: definicao.valor,
      p_vigente_desde: definicao.vigenteDesde,
    });
    if (error !== null) {
      const codigo =
        CODIGO_DA_FALHA[error.code] ?? (status === 403 ? 'acao_fora_do_papel_na_equipe' : 'falha_no_servidor');
      return falha({ codigo });
    }
    return sucesso({ id: definicao.consultorId, tipo: definicao.tipo, vigenteDesde: definicao.vigenteDesde });
  };
}

export function comporCapacidadeECustoHora(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDaCapacidadeECustoHora {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    definir: criarDefinicaoDaCapacidadeECustoHoraSupabase(cliente),
  };
}
