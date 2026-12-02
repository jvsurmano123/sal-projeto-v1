import type { Hectares } from '../compartilhado/hectares.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { emKgPvPorHa, type SuporteNasEpocas } from './capacidadeDeSuporte.ts';

export type SuporteDoPastoNaFazenda = {
  readonly areaEfetiva: Hectares;
  readonly suporte: SuporteNasEpocas;
};

export type ErroDeSuporteDaFazenda = { readonly codigo: 'fazenda_sem_pasto' };

export function capacidadeDeSuporteDaFazenda(
  pastos: ReadonlyArray<SuporteDoPastoNaFazenda>,
): Resultado<SuporteNasEpocas, ErroDeSuporteDaFazenda> {
  if (pastos.length === 0) {
    return falha({ codigo: 'fazenda_sem_pasto' });
  }
  const areaEfetivaTotal = pastos.reduce((soma, pasto) => soma + pasto.areaEfetiva, 0);
  const mediaPonderada = (campo: keyof SuporteNasEpocas) =>
    emKgPvPorHa(pastos.reduce((soma, pasto) => soma + pasto.suporte[campo] * pasto.areaEfetiva, 0) / areaEfetivaTotal);
  return sucesso({
    nasAguas: mediaPonderada('nasAguas'),
    naSeca: mediaPonderada('naSeca'),
    mediaDoAno: mediaPonderada('mediaDoAno'),
  });
}
