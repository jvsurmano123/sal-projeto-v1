import type { GeradorDeId, GravadorDasConfiguracoesDaFazenda } from '@central/aplicacao';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao } from './chamarFuncao.ts';

export function criarGravadorDaConfiguracao(
  cliente: ClienteSupabase,
  ids: GeradorDeId,
): GravadorDasConfiguracoesDaFazenda {
  return {
    salvar: ({ fazendaId, pesoDoSacoKg, capacidadeDoVeiculoKg }) =>
      chamarFuncao(cliente, 'salvar-configuracao-fazenda', {
        chave: ids.gerar(),
        id: fazendaId,
        comando: {
          tipo: 'salvar',
          configuracao: { fazendaId, pesoDoSacoKg, capacidadeDoVeiculoKg },
        },
      }),
  };
}
