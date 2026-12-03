import type { AjusteLocalDaFazenda, MesDoAno, ParametrosDeManejo } from '@central/dominio';

export type OrigemDaPremissa = 'padrao_maxima' | 'ajuste_da_fazenda';

export type PremissaDaFazenda<V> = { readonly valor: V; readonly origem: OrigemDaPremissa };

export type PremissasDaFazenda = {
  readonly ofertaDeForragemNasAguas: PremissaDaFazenda<number>;
  readonly ofertaDeForragemNaSeca: PremissaDaFazenda<number>;
  readonly consumoDoPesoVivo: PremissaDaFazenda<number>;
  readonly mesDeInicioDasAguas: PremissaDaFazenda<MesDoAno>;
  readonly materiaSecaDaSilagem: PremissaDaFazenda<number>;
  readonly toneladasDeSilagemPorHectare: PremissaDaFazenda<number>;
  readonly justificativaDoAjuste: string | null;
};

export function premissasDaFazenda(
  manejo: ParametrosDeManejo,
  ajuste: AjusteLocalDaFazenda | undefined,
): PremissasDaFazenda {
  const ajustados: ReadonlyArray<string> = Object.keys(ajuste?.valores ?? {});
  function premissa<V>(campo: string, valor: V): PremissaDaFazenda<V> {
    return { valor, origem: ajustados.includes(campo) ? 'ajuste_da_fazenda' : 'padrao_maxima' };
  }
  return {
    ofertaDeForragemNasAguas: premissa('ofertaDeForragemNasAguas', manejo.ofertaDeForragemNasAguas),
    ofertaDeForragemNaSeca: premissa('ofertaDeForragemNaSeca', manejo.ofertaDeForragemNaSeca),
    consumoDoPesoVivo: premissa('consumoDoPesoVivo', manejo.consumoDoPesoVivo),
    mesDeInicioDasAguas: premissa('mesDeInicioDasAguas', manejo.mesDeInicioDasAguas),
    materiaSecaDaSilagem: premissa('materiaSecaDaSilagem', manejo.materiaSecaDaSilagem),
    toneladasDeSilagemPorHectare: premissa('toneladasDeSilagemPorHectare', manejo.toneladasDeSilagemPorHectare),
    justificativaDoAjuste: ajuste?.justificativa ?? null,
  };
}
