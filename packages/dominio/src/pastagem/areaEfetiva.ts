import type { Fracao } from '../compartilhado/fracao';
import type { Hectares } from '../compartilhado/hectares';
import { marcar } from '../compartilhado/marca';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado';

export type ErroDeAreaEfetiva = { readonly codigo: 'area_efetiva_zerada'; readonly areaFormada: Hectares };

export function areaEfetiva(areaFormada: Hectares, fracaoEfetiva: Fracao): Resultado<Hectares, ErroDeAreaEfetiva> {
  if (fracaoEfetiva === 0) {
    return falha({ codigo: 'area_efetiva_zerada', areaFormada });
  }
  return sucesso(marcar<number, 'Hectares'>(areaFormada * fracaoEfetiva));
}
