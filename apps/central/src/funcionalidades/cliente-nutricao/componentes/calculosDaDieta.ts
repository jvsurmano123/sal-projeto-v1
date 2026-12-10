import type { SistemaDaDietaDaTelaDeNutricao } from '@central/aplicacao';
import { necessidadePorIngrediente } from '@central/dominio';

export type NecessidadeDoIngrediente = { readonly ingrediente: string; readonly toneladas: number };

export function diasDoGiro(sistema: SistemaDaDietaDaTelaDeNutricao) {
  return sistema.fases.reduce((soma, fase) => soma + fase.dias, 0);
}

export function necessidadeDoGiro(sistema: SistemaDaDietaDaTelaDeNutricao): readonly NecessidadeDoIngrediente[] {
  return necessidadePorIngrediente(sistema);
}

export function kgMedioPorDia(sistema: SistemaDaDietaDaTelaDeNutricao) {
  const dias = diasDoGiro(sistema);
  if (dias === 0) return 0;
  return sistema.fases.reduce((soma, fase) => soma + fase.dias * fase.kgPorCabecaDia, 0) / dias;
}
