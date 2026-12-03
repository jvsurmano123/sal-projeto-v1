import type { SistemaDaDietaDaTelaDeNutricao } from '@central/aplicacao';

export type NecessidadeDoIngrediente = { readonly ingrediente: string; readonly toneladas: number };

export function diasDoGiro(sistema: SistemaDaDietaDaTelaDeNutricao) {
  return sistema.fases.reduce((soma, fase) => soma + fase.dias, 0);
}

export function necessidadeDoGiro(sistema: SistemaDaDietaDaTelaDeNutricao): readonly NecessidadeDoIngrediente[] {
  return sistema.ingredientes.map((ingrediente) => {
    const kgPorCabeca = sistema.fases.reduce(
      (soma, fase) => soma + (fase.dias * fase.kgPorCabecaDia * (fase.composicaoPct[ingrediente] ?? 0)) / 100,
      0,
    );
    return { ingrediente, toneladas: (kgPorCabeca * sistema.entradas) / 1000 };
  });
}

export function kgMedioPorDia(sistema: SistemaDaDietaDaTelaDeNutricao) {
  const dias = diasDoGiro(sistema);
  if (dias === 0) return 0;
  return sistema.fases.reduce((soma, fase) => soma + fase.dias * fase.kgPorCabecaDia, 0) / dias;
}
