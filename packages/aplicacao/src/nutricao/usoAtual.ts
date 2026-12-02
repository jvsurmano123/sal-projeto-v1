import type { SuplementoEmUso } from '@central/dominio';
import type { LoteDoRebanhoAtual, SuplementoDaFazenda } from './portas.ts';

export function suplementosEmUso(
  lotes: ReadonlyArray<LoteDoRebanhoAtual>,
  suplementos: ReadonlyArray<SuplementoDaFazenda>,
): ReadonlyArray<SuplementoEmUso> {
  return lotes.flatMap(({ categoria, suplementoId }) =>
    suplementoId === null
      ? []
      : [
          {
            categoria,
            suplemento: suplementoId,
            consumoDeReferencia: suplementos.find(({ id }) => id === suplementoId)?.consumoDeReferencia ?? null,
          },
        ],
  );
}
