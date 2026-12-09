import { falha, sucesso } from '@central/dominio';
import type { TipoDePadraoDeTabela } from '@central/contratos';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import type { RepositorioDosPadroesDeTabela } from '../padroesDeTabela.ts';

export function criarRepositorioDosPadroesDeTabelaSupabase(cliente: ClienteDoServidor): RepositorioDosPadroesDeTabela {
  return {
    proximoNumero: async (tipo: TipoDePadraoDeTabela) => {
      const { data, error } = await cliente
        .from('padrao_versao')
        .select('numero')
        .eq('tipo', tipo)
        .eq('estado', 'publicada')
        .order('numero', { ascending: false })
        .limit(1);
      if (error !== null) return falha({ codigo: 'falha_no_servidor' });
      return sucesso((data[0]?.numero ?? 0) + 1);
    },
    publicar: async (pedido) => {
      const { error } = await cliente.rpc('publicar_padrao_de_tabela', {
        p_tipo: pedido.tipo,
        p_numero: pedido.numero,
        p_conteudo: pedido.conteudo,
        p_vigente_desde: pedido.vigenteDesde,
        p_autor_id: pedido.autorId,
      });
      return error === null ? sucesso(null) : falha({ codigo: 'falha_no_servidor' });
    },
  };
}
