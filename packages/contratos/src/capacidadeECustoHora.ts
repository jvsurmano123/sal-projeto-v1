import { z } from 'zod';

export const esquemaDoPedidoDeCapacidadeECustoHora = z.strictObject({
  chave: z.uuid(),
  id: z.uuid(),
  comando: z.strictObject({
    tipo: z.enum(['capacidade', 'custo_hora']),
    valor: z.number().positive().max(10_000),
    vigenteDesde: z.iso.date(),
  }),
});

export type PedidoDeCapacidadeECustoHora = z.infer<typeof esquemaDoPedidoDeCapacidadeECustoHora>;

export const esquemaDaCapacidadeECustoHoraGravados = z.strictObject({
  id: z.uuid(),
  tipo: z.enum(['capacidade', 'custo_hora']),
  vigenteDesde: z.iso.date(),
});

export type CapacidadeECustoHoraGravados = z.infer<typeof esquemaDaCapacidadeECustoHoraGravados>;
