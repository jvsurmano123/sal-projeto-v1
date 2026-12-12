import type { GeradorDeId, GravadorDoPbc } from '@central/aplicacao';
import { esquemaDaNotaDoPbcRegistrada, esquemaDoPbcEmPdf } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { geradorDeIdDoAparelho } from '../../ids.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao } from './chamarFuncao.ts';
import { notaDaTela } from './registrosDoPbc.ts';

export function criarGravadorDoPbc(cliente: ClienteSupabase, ids: GeradorDeId = geradorDeIdDoAparelho): GravadorDoPbc {
  return {
    registrarNota: async ({ fazendaId, indicador, texto, visibilidade }) => {
      const chamada = await chamarFuncao(cliente, 'registrar-nota-do-pbc', {
        chave: ids.gerar(),
        fazendaId,
        indicador,
        texto,
        visibilidade,
      });
      if (!chamada.ok) return chamada;
      const lida = esquemaDaNotaDoPbcRegistrada.safeParse(chamada.valor);
      if (!lida.success) return falha({ codigo: 'falha_no_servidor' });
      return sucesso(
        notaDaTela({
          id: lida.data.id,
          texto: lida.data.texto,
          visibilidade: lida.data.visibilidade,
          autor_nome: lida.data.autor,
          criado_em: lida.data.registradaEm,
        }),
      );
    },
    exportarPdf: async ({ fazendaId, visao }) => {
      const chamada = await chamarFuncao(cliente, 'exportar-pbc', { fazendaId, visao });
      if (!chamada.ok) return chamada;
      const lida = esquemaDoPbcEmPdf.safeParse(chamada.valor);
      if (!lida.success) return falha({ codigo: 'falha_no_servidor' });
      return sucesso(lida.data);
    },
  };
}
