import { z } from 'zod';

export const esquemaDeDecidirSugestao = z.strictObject({
  sugestaoId: z.uuid(),
  decisao: z.enum(['aceita', 'recusada']),
  motivo: z.string().trim().max(2000).nullable(),
});

export type DecidirSugestao = z.infer<typeof esquemaDeDecidirSugestao>;

export const esquemaDaSugestaoDecidida = z.strictObject({
  id: z.uuid(),
  versao: z.number().int().min(1),
});

export type SugestaoDecidida = z.infer<typeof esquemaDaSugestaoDecidida>;
