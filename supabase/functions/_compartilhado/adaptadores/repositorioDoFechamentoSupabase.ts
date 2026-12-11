import type { ConteudoDoFechamentoPublicado } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { z } from 'zod';
import { paraJson } from '../paraJson.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import type { RepositorioDoFechamento, VersaoDoFechamentoPublicado } from '../fechamento.ts';
import { falhaNaFuncao } from '../resposta.ts';

const respostaDaPublicacao = z.object({ versao: z.number().int().min(1), vigente_desde: z.string() });

export function criarRepositorioDoFechamentoSupabase(cliente: ClienteDoServidor): RepositorioDoFechamento {
  return {
    publicar: async ({ fazendaId, conteudo, autorId }) => {
      const resposta = await cliente.rpc('publicar_fechamento', {
        p_fazenda_id: fazendaId,
        p_ano: conteudo.ano,
        p_mes: conteudo.mes,
        p_entrada: paraJson(conteudo),
        p_autor_id: autorId,
        ...(conteudo.comentario === null ? {} : { p_comentario: conteudo.comentario }),
      });
      if (resposta.error !== null) {
        const codigo = resposta.error.code === '42501' ? 'sem_permissao' : 'defeito';
        return falha(
          falhaNaFuncao(codigo, { codigo: codigo === 'sem_permissao' ? 'sem_permissao' : 'defeito_interno' }),
        );
      }
      const lida = respostaDaPublicacao.safeParse(resposta.data);
      if (!lida.success) return falha(falhaNaFuncao('defeito', { codigo: 'defeito_interno' }));
      const versao: VersaoDoFechamentoPublicado = { versao: lida.data.versao, vigenteDesde: lida.data.vigente_desde };
      return sucesso(versao);
    },
  };
}

export type { ConteudoDoFechamentoPublicado };
