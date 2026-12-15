import type { DadosDasConfiguracoesDaTelaDeCadastro } from '@central/aplicacao';

export const PESO_PADRAO_DO_SACO_KG = 30;

export type LidoDaConfiguracao = {
  readonly fazenda: string | null;
  readonly pesoDoSacoKg: number | null;
  readonly capacidadeDoVeiculoKg: number | null;
  readonly racas: readonly { readonly nome: string; readonly ativo: boolean }[];
};

export function configuracoesDaTela(lido: LidoDaConfiguracao): DadosDasConfiguracoesDaTelaDeCadastro {
  const pesoDoSacoKg = lido.pesoDoSacoKg ?? PESO_PADRAO_DO_SACO_KG;
  return {
    fazenda: lido.fazenda ?? 'Fazenda sem nome',
    pesoDoSacoKg,
    capacidadeDoVeiculoKg: lido.capacidadeDoVeiculoKg,
    racas: lido.racas.filter((raca) => raca.ativo).map((raca) => raca.nome),
  };
}
