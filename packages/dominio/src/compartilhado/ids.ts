import { marcar, type Marca } from './marca.ts';
import { falha, sucesso, type Resultado } from './resultado.ts';

export type IdDeEvento = Marca<string, 'IdDeEvento'>;

export type ErroDeIdDeEvento = { readonly codigo: 'id_de_evento_invalido'; readonly informado: string };

const FORMATO_UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function paraIdDeEvento(informado: string): Resultado<IdDeEvento, ErroDeIdDeEvento> {
  const normalizado = informado.toLowerCase();
  if (!FORMATO_UUID_V7.test(normalizado)) {
    return falha({ codigo: 'id_de_evento_invalido', informado });
  }
  return sucesso(marcar<string, 'IdDeEvento'>(normalizado));
}
