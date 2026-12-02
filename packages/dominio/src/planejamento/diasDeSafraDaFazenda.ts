import type { Dias } from '../compartilhado/dias.ts';
import type { Hectares } from '../compartilhado/hectares.ts';

export type ForrageiraNaArea = { readonly diasDeSafra: Dias; readonly areaEfetiva: Hectares };

export function diasDeSafraDaFazenda(pastos: ReadonlyArray<ForrageiraNaArea>): Dias | null {
  const areaCom = (dias: Dias) =>
    pastos.filter(({ diasDeSafra }) => diasDeSafra === dias).reduce((soma, { areaEfetiva }) => soma + areaEfetiva, 0);
  return [...new Set(pastos.map(({ diasDeSafra }) => diasDeSafra))].reduce<Dias | null>(
    (predominante, dias) => (predominante === null || areaCom(dias) > areaCom(predominante) ? dias : predominante),
    null,
  );
}
