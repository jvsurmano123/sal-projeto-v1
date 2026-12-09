import { z } from 'zod';

const local = z.strictObject({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  precisaoEmMetros: z.number().positive(),
});

const em = z.iso.datetime({ offset: true });
const visitaId = z.uuid();
const fotoRef = z.string().min(1).nullable();
const hora = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/);

export const esquemasDaVisita = {
  visita_aberta: z.strictObject({
    visitaId,
    objetivo: z.string().trim().min(1),
    hora,
    local,
    em,
    kmInicial: z.number().nonnegative().optional(),
  }),
  roteiro_item: z.strictObject({
    visitaId,
    itemId: z.string().min(1),
    situacao: z.enum(['ok', 'atencao', 'problema']),
    fotoRef,
    em,
  }),
  observacao: z.strictObject({ visitaId, texto: z.string().trim().min(1), em }),
  odometro_inicial: z.strictObject({ visitaId, km: z.number().nonnegative(), fotoRef, em }),
  odometro_final: z.strictObject({ visitaId, km: z.number().nonnegative(), fotoRef, em }),
  visita_encerrada: z.strictObject({
    visitaId,
    local,
    em,
    tempoNaFazendaMinutos: z.number().int().nonnegative().nullable(),
  }),
} as const;
