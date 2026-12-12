import type { ChaveReutilizada, FalhaDeConexao, RepositorioDasNotasDoPbc } from '@central/aplicacao';
import { falha, sucesso, type RecusaDaNotaDoPbc } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const CHAVE_JA_USADA_COM_OUTRO_CONTEUDO = '23505';
const SEM_PERMISSAO = '42501';

function falhaDaGravacao(
  codigoDoBanco: string,
  status: number,
  fazendaId: string,
): FalhaDeConexao | ChaveReutilizada | RecusaDaNotaDoPbc {
  if (codigoDoBanco === CHAVE_JA_USADA_COM_OUTRO_CONTEUDO) return { codigo: 'chave_reutilizada' };
  if (codigoDoBanco === SEM_PERMISSAO) return { codigo: 'acao_fora_do_perfil', fazendaId };
  return falhaDoSupabase(status);
}

export function criarRepositorioDasNotasDoPbcSupabase(cliente: ClienteDoServidor): RepositorioDasNotasDoPbc {
  return {
    registrarNotaDoPbc: async (nota) => {
      const { error, status } = await cliente.rpc('registrar_nota_do_pbc', {
        p_chave: nota.chave,
        p_fazenda_id: nota.fazendaId,
        p_indicador: nota.indicador ?? '',
        p_texto: nota.texto,
        p_visibilidade: nota.visibilidade,
        p_autor_id: nota.autorId,
      });
      if (error !== null) return falha(falhaDaGravacao(error.code, status, nota.fazendaId));
      const lida = await cliente.from('nota_do_pbc').select('autor_nome, criado_em').eq('id', nota.chave).maybeSingle();
      if (lida.error !== null || lida.data === null) return falha(falhaDoSupabase(lida.status));
      return sucesso({
        id: nota.chave,
        fazendaId: nota.fazendaId,
        indicador: nota.indicador,
        texto: nota.texto,
        visibilidade: nota.visibilidade,
        autor: lida.data.autor_nome,
        registradaEm: new Date(lida.data.criado_em).toISOString(),
      });
    },
  };
}
