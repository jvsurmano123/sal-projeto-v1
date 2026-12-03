import { z } from 'zod';

const TOLERANCIA_DAS_CASAS_DECIMAIS = 1e-6;

export function decimal(casas: number, limite: number) {
  const escala = 10 ** casas;
  return z
    .number()
    .min(0)
    .lt(limite)
    .refine((valor) => Math.abs(Math.round(valor * escala) - valor * escala) < TOLERANCIA_DAS_CASAS_DECIMAIS, {
      message: `até ${String(casas)} casas decimais`,
    });
}
