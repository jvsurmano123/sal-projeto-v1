import type { GeradorDeId, GravadorDasConfiguracoesDaFazenda } from '@central/aplicacao';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao } from './chamarFuncao.ts';
import { capacidadeEmKg } from './configuracaoDaFazenda.ts';

export function criarGravadorDaConfiguracao(
  cliente: ClienteSupabase,
  ids: GeradorDeId,
): GravadorDasConfiguracoesDaFazenda {
  return {
    salvar: ({ fazendaId, pesoDoSacoKg, capacidadeDoVeiculoSacos }) =>
      chamarFuncao(cliente, 'salvar-configuracao-fazenda', {
        chave: ids.gerar(),
        id: fazendaId,
        comando: {
          tipo: 'salvar',
          configuracao: {
            fazendaId,
            pesoDoSacoKg,
            capacidadeDoVeiculoKg: capacidadeEmKg(pesoDoSacoKg, capacidadeDoVeiculoSacos),
          },
        },
      }),
  };
}
