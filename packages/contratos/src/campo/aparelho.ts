import { z } from 'zod';

export const esquemaDeRegistrarAparelho = z.strictObject({
  aparelhoId: z.string().min(1).max(100),
  segredoDoAparelho: z.string().min(32).max(128).optional(),
});

export const esquemaDoAparelhoRegistrado = z.strictObject({
  registros: z.number().int().min(0),
});

export type RegistrarAparelho = z.infer<typeof esquemaDeRegistrarAparelho>;
export type AparelhoRegistrado = z.infer<typeof esquemaDoAparelhoRegistrado>;
