import type { RastreadorDeErros } from '@central/aplicacao';

export const rastreadorNulo: RastreadorDeErros = {
  capturar: () => Promise.resolve(undefined),
};
