import { falha, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import type { RepositorioDosPadroesDeTabela } from '../padroesDeTabela.ts';

export function criarRepositorioDosPadroesDeTabelaSupabase(cliente: ClienteDoServidor): RepositorioDosPadroesDeTabela {
  return {
    publicar: async (pedido) => {
      const { data, error } = await cliente.rpc('publicar_padrao_de_tabela_com_chave', {
        p_tipo: pedido.tipo,
        p_conteudo: pedido.conteudo,
        p_autor_id: pedido.autorId,
        ...(pedido.chaveDePedido === undefined ? {} : { p_chave: pedido.chaveDePedido }),
      });
      if (error !== null || data === null) return falha({ codigo: 'falha_no_servidor' });
      const versao = await cliente.from('padrao_versao').select('numero').eq('id', data).maybeSingle();
      return versao.error === null && versao.data !== null
        ? sucesso(versao.data.numero)
        : falha({ codigo: 'falha_no_servidor' });
    },
  };
}
