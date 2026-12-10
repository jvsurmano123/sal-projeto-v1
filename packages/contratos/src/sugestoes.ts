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

export const esquemaDaAcaoDoConsultorNaSugestao = z.discriminatedUnion('acao', [
  z.strictObject({
    acao: z.literal('sugerir'),
    fazendaId: z.uuid(),
    sugestaoId: z.uuid(),
    sacos: z.number().int().positive().nullable(),
  }),
  z.strictObject({
    acao: z.literal('descartar'),
    fazendaId: z.uuid(),
    sugestaoId: z.uuid(),
    motivo: z.string().trim().min(1).max(2000),
  }),
  z.strictObject({
    acao: z.literal('marcar'),
    fazendaId: z.uuid(),
    eventoId: z.uuid(),
    sacos: z.number().int().positive(),
    motivo: z.string().trim().min(1).max(2000),
  }),
]);

export type AcaoDoConsultorNaSugestao = z.infer<typeof esquemaDaAcaoDoConsultorNaSugestao>;

export const esquemaDeDecidirSugestaoPelaFazenda = z.strictObject({
  fazendaId: z.uuid(),
  sugestaoId: z.uuid(),
  decisao: z.enum(['aceita', 'recusada']),
  motivo: z.string().trim().max(2000).nullable(),
});

export type DecidirSugestaoPelaFazenda = z.infer<typeof esquemaDeDecidirSugestaoPelaFazenda>;
