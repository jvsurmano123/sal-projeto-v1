import { z } from 'zod';

const MAIOR_NOME = 120;
const MAIOR_LISTA = 500;

export const esquemaDeGuardarPasto = z.strictObject({
  modo: z.enum(['cadastrar', 'alterar']),
  pastoId: z.uuid(),
  fazendaId: z.uuid(),
  retiroId: z.uuid(),
  nome: z.string().max(MAIOR_NOME),
  areaFormada: z.number(),
  areaCalculadaHa: z.number().positive().nullable(),
  valeACalculada: z.boolean(),
});

export const esquemaDoPastoGuardado = z.strictObject({
  fazendaId: z.uuid(),
  pastoId: z.uuid(),
  retiroId: z.uuid(),
  nome: z.string().min(1),
  areaFormada: z.number().positive(),
  areaCalculada: z.number().positive().nullable(),
  valeACalculada: z.boolean(),
  registradoEm: z.iso.datetime(),
});

export const esquemaDeInativarPastos = z.strictObject({
  fazendaId: z.uuid(),
  pastoIds: z.array(z.uuid()).max(MAIOR_LISTA),
});

export const esquemaDosPastosInativados = z.strictObject({
  fazendaId: z.uuid(),
  pastoIds: z.array(z.uuid()),
  inativadosEm: z.iso.datetime(),
});

export type GuardarPasto = z.infer<typeof esquemaDeGuardarPasto>;
export type PastoGravado = z.infer<typeof esquemaDoPastoGuardado>;
export type InativarPastos = z.infer<typeof esquemaDeInativarPastos>;
export type PastosInativados = z.infer<typeof esquemaDosPastosInativados>;
