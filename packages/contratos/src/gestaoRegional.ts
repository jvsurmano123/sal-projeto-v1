import { NOTA_MAXIMA_DO_NPS } from '@central/dominio';
import { z } from 'zod';

const TAMANHO_DO_COMENTARIO = 2000;
const dia = z.iso.date();

function pedidoCom<C extends z.ZodType>(comando: C) {
  return z.strictObject({ chave: z.uuid(), id: z.uuid(), comando });
}

export const esquemaDoPedidoDaSatisfacao = pedidoCom(
  z.strictObject({
    tipo: z.literal('responder'),
    resposta: z.strictObject({
      id: z.uuid(),
      fazendaId: z.uuid(),
      nota: z.number().int().min(0).max(NOTA_MAXIMA_DO_NPS),
      comentario: z.string().max(TAMANHO_DO_COMENTARIO),
    }),
  }),
);

export const esquemaDoPedidoDaCarteira = pedidoCom(
  z.discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('trocar_responsavel'), consultorId: z.uuid(), inicio: dia }),
    z.strictObject({ tipo: z.literal('trocar_secundario'), consultorId: z.uuid().nullable(), inicio: dia }),
    z.strictObject({ tipo: z.literal('troca_temporaria'), consultorId: z.uuid(), inicio: dia, fim: dia }),
  ]),
);

export const esquemaDaLinhaDaSatisfacao = z
  .object({
    id: z.string(),
    fazenda_id: z.string(),
    versao: z.number().int().min(1),
    nota: z.number().int(),
    comentario: z.string(),
    respondente_id: z.string(),
    respondido_em: z.string(),
  })
  .transform((linha) => ({
    id: linha.id,
    fazendaId: linha.fazenda_id,
    versao: linha.versao,
    nota: linha.nota,
    comentario: linha.comentario,
    respondenteId: linha.respondente_id,
    respondidoEm: linha.respondido_em,
  }));
