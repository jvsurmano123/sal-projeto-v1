import type { FalhaDeConexao } from '@central/aplicacao';

const STATUS_SEM_RESPOSTA = 0;

export function falhaDoSupabase(status: number): FalhaDeConexao {
  return status === STATUS_SEM_RESPOSTA ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' };
}
