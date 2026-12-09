import { z } from 'zod';

export const esquemaDoPedidoDoRetiro = z.strictObject({
  chave: z.uuid(),
  id: z.uuid(),
  comando: z.discriminatedUnion('tipo', [
    z.strictObject({
      tipo: z.literal('criar'),
      fazendaId: z.uuid(),
      nome: z.string().trim().min(1).max(160),
    }),
    z.strictObject({ tipo: z.literal('inativar'), fazendaId: z.uuid() }),
    z.strictObject({
      tipo: z.literal('editar'),
      fazendaId: z.uuid(),
      nome: z.string().trim().min(1).max(160),
    }),
  ]),
});

export type PedidoDoRetiro = z.infer<typeof esquemaDoPedidoDoRetiro>;

export const esquemaDoRetiroGravado = z.strictObject({
  id: z.uuid(),
  versao: z.number().int().min(1),
});

export type RetiroGravado = z.infer<typeof esquemaDoRetiroGravado>;
