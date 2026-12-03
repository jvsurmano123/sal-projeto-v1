import type { GravadorDoCalendarioSanitario } from '@central/aplicacao';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao } from './chamarFuncao.ts';

const TIPO = 'calendario_sanitario';

export function criarGravadorDoCalendarioSanitario(cliente: ClienteSupabase): GravadorDoCalendarioSanitario {
  return {
    salvarRascunho: ({ fazendaId, ano, revisao, itens }) =>
      chamarFuncao(cliente, 'salvar-rascunho', {
        tipo: TIPO,
        fazendaId,
        ano,
        revisao,
        itens: itens.map(({ categoriaId, mes, produtoId, dose, unidadeDose, obrigatorio }) => ({
          categoriaId,
          mes,
          produtoId,
          dose,
          unidadeDose,
          obrigatorio,
        })),
      }),
    publicar: ({ fazendaId, ano, versaoEsperada }) =>
      chamarFuncao(cliente, 'publicar-documento', { tipo: TIPO, fazendaId, ano, versaoEsperada }),
  };
}
