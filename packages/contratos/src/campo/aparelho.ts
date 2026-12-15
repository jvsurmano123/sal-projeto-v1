import { z } from 'zod';

export const APARELHO_DA_CENTRAL = 'central';

export const idDoAparelhoDoCampo = z
  .string()
  .min(1)
  .max(100)
  .refine((valor) => valor !== APARELHO_DA_CENTRAL, { message: 'aparelhoId reservado à central' });

export const esquemaDeRegistrarAparelho = z.strictObject({
  aparelhoId: idDoAparelhoDoCampo,
  segredoDoAparelho: z.string().min(32).max(128).optional(),
});

export const esquemaDoAparelhoRegistrado = z.strictObject({
  registros: z.number().int().min(0),
});

export type RegistrarAparelho = z.infer<typeof esquemaDeRegistrarAparelho>;
export type AparelhoRegistrado = z.infer<typeof esquemaDoAparelhoRegistrado>;
