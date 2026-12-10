import type { GravadorDaFichaDoPasto } from '@central/aplicacao';
import { geradorDeIdDoAparelho } from '../../ids.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao } from './chamarFuncao.ts';

export function criarGravadorDaFichaDoPasto(cliente: ClienteSupabase): GravadorDaFichaDoPasto {
  return {
    guardarVedacaoPlanejada: ({ fazendaId, pastoId, inicio, fim, motivo }) =>
      chamarFuncao(cliente, 'guardar-vedacao-planejada', {
        chave: geradorDeIdDoAparelho.gerar(),
        fazendaId,
        pastoId,
        inicio,
        fim,
        motivo,
      }),
  };
}
