import { z } from 'zod';
import { texto } from '../campo/valores.ts';

export const TIPOS_DE_PEDIDO_LGPD = ['copia', 'exclusao'] as const;

export const DIAS_DO_PRAZO_LGPD = 15;

export const esquemaDeAtenderPedidoLgpd = z.discriminatedUnion('acao', [
  z.strictObject({
    acao: z.literal('registrar'),
    fazendaId: z.uuid(),
    tipo: z.enum(TIPOS_DE_PEDIDO_LGPD),
  }),
  z.strictObject({ acao: z.literal('atender'), pedidoId: z.uuid() }),
]);

export const esquemaDoPedidoLgpdNaResposta = z.strictObject({
  pedidoId: z.uuid(),
  situacao: z.enum(['aberto', 'atendido', 'recusado']),
  prazoEm: z.iso.datetime(),
  resumo: texto,
});

export type PedidoLgpd = z.infer<typeof esquemaDeAtenderPedidoLgpd>;
export type TipoDePedidoLgpd = (typeof TIPOS_DE_PEDIDO_LGPD)[number];
export type PedidoLgpdNaResposta = z.infer<typeof esquemaDoPedidoLgpdNaResposta>;
