import { TIPOS_DA_BUSCA_NA_CENTRAL } from '@central/dominio';
import { z } from 'zod';

export const esquemaDaLinhaDaBuscaNaCentral = z
  .object({
    tipo: z.enum(TIPOS_DA_BUSCA_NA_CENTRAL),
    id: z.string().min(1),
    titulo: z.string(),
    subtitulo: z.string(),
    fazenda_id: z.string().nullable(),
    cliente_id: z.string().nullable(),
    total: z.number().int().min(0),
  })
  .transform((linha) => ({
    tipo: linha.tipo,
    id: linha.id,
    titulo: linha.titulo,
    subtitulo: linha.subtitulo,
    fazendaId: linha.fazenda_id,
    clienteId: linha.cliente_id,
    total: linha.total,
  }));

export type LinhaDaBuscaNaCentral = z.infer<typeof esquemaDaLinhaDaBuscaNaCentral>;
