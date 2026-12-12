import type { FalhaDaGravacaoDaRegiao, RepositorioDeRegioes } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const FALHA_DA_REGIAO_PELO_CODIGO: Readonly<Partial<Record<string, FalhaDaGravacaoDaRegiao>>> = {
  '42501': { codigo: 'acao_fora_do_papel_na_equipe' },
  '23505': { codigo: 'registro_recusado' },
  '23514': { codigo: 'registro_recusado' },
  '23503': { codigo: 'registro_recusado' },
  '23502': { codigo: 'registro_recusado' },
  '40001': { codigo: 'registro_recusado' },
  P0002: { codigo: 'registro_nao_encontrado' },
};

type RespostaDoRpc = { readonly error: { readonly code: string } | null; readonly status: number };

function resultadoDoRpc(resposta: RespostaDoRpc): Resultado<null, FalhaDaGravacaoDaRegiao> {
  if (resposta.error === null) return sucesso(null);
  return falha(FALHA_DA_REGIAO_PELO_CODIGO[resposta.error.code] ?? falhaDoSupabase(resposta.status));
}

export function criarRepositorioDeRegioesSupabase(cliente: ClienteDoServidor): RepositorioDeRegioes {
  return {
    criar: async (autorId, id, nome) =>
      resultadoDoRpc(await cliente.rpc('criar_regiao', { p_autor_id: autorId, p_id: id, p_nome: nome })),
    renomear: async (autorId, id, nome) =>
      resultadoDoRpc(await cliente.rpc('renomear_regiao', { p_autor_id: autorId, p_id: id, p_nome: nome })),
  };
}
