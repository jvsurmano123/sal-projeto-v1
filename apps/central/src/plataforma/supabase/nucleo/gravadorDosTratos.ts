import type { GravadorDosTratos } from '@central/aplicacao';
import { geradorDeIdDoAparelho } from '../../ids.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao } from './chamarFuncao.ts';

const TIPO = 'tratos';

export function criarGravadorDosTratos(cliente: ClienteSupabase): GravadorDosTratos {
  return {
    salvarRascunho: ({ fazendaId, ano, revisao, operacoes }) =>
      chamarFuncao(cliente, 'salvar-rascunho', {
        tipo: TIPO,
        fazendaId,
        ano,
        revisao,
        operacoes: operacoes.map(({ id, nome, insumoId, doseKgHa, mes, pastos }) => ({
          id: id ?? geradorDeIdDoAparelho.gerar(),
          nome,
          insumoId,
          doseKgHa,
          mes,
          pastos: pastos.map(({ pastoId, areaHa }) => ({ pastoId, areaHa })),
        })),
      }),
    publicar: ({ fazendaId, ano, versaoEsperada }) =>
      chamarFuncao(cliente, 'publicar-documento', { tipo: TIPO, fazendaId, ano, versaoEsperada }),
  };
}
