import type { GravadorDeAreasEChuva } from '@central/aplicacao';
import { geradorDeIdDoAparelho } from '../../ids.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao } from './chamarFuncao.ts';

export function criarGravadorDasAreasEChuva(cliente: ClienteSupabase): GravadorDeAreasEChuva {
  return {
    guardarAreaIntegrada: ({ fazendaId, nome, origem, tipo, areaHa, kgMsPorHa, meses }) =>
      chamarFuncao(cliente, 'guardar-area-integrada', {
        chave: geradorDeIdDoAparelho.gerar(),
        fazendaId,
        nome,
        origem,
        tipo,
        areaHa,
        kgMsPorHa,
        meses,
      }),
    registrarChuva: ({ fazendaId, dia, leituras }) =>
      chamarFuncao(cliente, 'registrar-chuva', {
        chave: geradorDeIdDoAparelho.gerar(),
        fazendaId,
        dia,
        leituras,
      }),
  };
}
