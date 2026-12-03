import type { DadosDasConfiguracoesDaTelaDeCadastro } from '@central/aplicacao';

export const PESO_PADRAO_DO_SACO_KG = 30;
const FATOR_DOS_KG = 10;

export type LidoDaConfiguracao = {
  readonly fazenda: string | null;
  readonly pesoDoSacoKg: number | null;
  readonly capacidadeDoVeiculoKg: number | null;
  readonly racas: readonly { readonly nome: string; readonly ativo: boolean }[];
};

export function capacidadeEmSacos(pesoDoSacoKg: number, capacidadeDoVeiculoKg: number | null) {
  if (capacidadeDoVeiculoKg === null || pesoDoSacoKg <= 0) return 0;
  return Math.round(capacidadeDoVeiculoKg / pesoDoSacoKg);
}

export function capacidadeEmKg(pesoDoSacoKg: number, capacidadeDoVeiculoSacos: number) {
  return Math.round(pesoDoSacoKg * capacidadeDoVeiculoSacos * FATOR_DOS_KG) / FATOR_DOS_KG;
}

export function configuracoesDaTela(lido: LidoDaConfiguracao): DadosDasConfiguracoesDaTelaDeCadastro {
  const pesoDoSacoKg = lido.pesoDoSacoKg ?? PESO_PADRAO_DO_SACO_KG;
  return {
    fazenda: lido.fazenda ?? 'Fazenda sem nome',
    pesoDoSacoKg,
    capacidadeDoVeiculoSacos: capacidadeEmSacos(pesoDoSacoKg, lido.capacidadeDoVeiculoKg),
    racas: lido.racas.filter((raca) => raca.ativo).map((raca) => raca.nome),
  };
}
