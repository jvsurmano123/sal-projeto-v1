import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

const EPOCAS = ['aguas', 'seca'] as const;

export type Epoca = (typeof EPOCAS)[number];

export type ErroDeEpoca = { readonly codigo: 'epoca_invalida'; readonly informado: string };

export function criarEpoca(informado: string): Resultado<Epoca, ErroDeEpoca> {
  const epoca = EPOCAS.find((conhecida) => conhecida === informado);
  if (epoca === undefined) {
    return falha({ codigo: 'epoca_invalida', informado });
  }
  return sucesso(epoca);
}
