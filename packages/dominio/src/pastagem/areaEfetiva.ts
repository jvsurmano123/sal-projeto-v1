import type { Fracao } from '../compartilhado/fracao.ts';
import type { Hectares } from '../compartilhado/hectares.ts';
import { marcar } from '../compartilhado/marca.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type ErroDeAreaEfetiva = { readonly codigo: 'area_efetiva_zerada'; readonly areaFormada: Hectares };

export function areaEfetiva(areaFormada: Hectares, fracaoEfetiva: Fracao): Resultado<Hectares, ErroDeAreaEfetiva> {
  if (fracaoEfetiva === 0) {
    return falha({ codigo: 'area_efetiva_zerada', areaFormada });
  }
  return sucesso(marcar<number, 'Hectares'>(areaFormada * fracaoEfetiva));
}
