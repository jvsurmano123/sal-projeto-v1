import { ehPapelNaEquipeMaxima, falha, sucesso } from '@central/dominio';
import type { LeitorDePapeisNaEquipeMaxima } from '@central/aplicacao';
import type { ClienteSupabase } from './clienteSupabase';

const STATUS_SEM_RESPOSTA = 0;

export function criarLeitorDePapeisSupabase(cliente: ClienteSupabase) {
  return {
    lerPapeisAtivos: async (usuarioId) => {
      const { data, error, status } = await cliente
        .from('equipe_maxima')
        .select('papel')
        .eq('usuario_id', usuarioId)
        .eq('ativo', true);
      if (error !== null) {
        return falha(status === STATUS_SEM_RESPOSTA ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' });
      }
      return sucesso(data.map((linha) => linha.papel).filter(ehPapelNaEquipeMaxima));
    },
  } satisfies LeitorDePapeisNaEquipeMaxima;
}
