import { z } from 'zod';

const visibilidadeDaNotaDoPbc = z.enum(['publica', 'privada']);

export const esquemaDeRegistrarNotaDoPbc = z.strictObject({
  chave: z.uuid(),
  fazendaId: z.uuid(),
  indicador: z.string().trim().max(120).nullable(),
  texto: z.string().trim().min(1).max(2000),
  visibilidade: visibilidadeDaNotaDoPbc,
});

export const esquemaDaNotaDoPbcRegistrada = z.strictObject({
  id: z.uuid(),
  fazendaId: z.uuid(),
  indicador: z.string().min(1).nullable(),
  texto: z.string().min(1),
  visibilidade: visibilidadeDaNotaDoPbc,
  autor: z.string().min(1),
  registradaEm: z.iso.datetime(),
});

export const esquemaDoPedidoDoPbcEmPdf = z.strictObject({
  fazendaId: z.uuid(),
  visao: z.enum(['equipe', 'cliente']),
});

export const esquemaDoPbcEmPdf = z.strictObject({
  nome: z.string().min(1),
  pdfEmBase64: z.string().min(1),
});

export type RegistrarNotaDoPbc = z.infer<typeof esquemaDeRegistrarNotaDoPbc>;
export type NotaDoPbcRegistrada = z.infer<typeof esquemaDaNotaDoPbcRegistrada>;
export type PedidoDoPbcEmPdf = z.infer<typeof esquemaDoPedidoDoPbcEmPdf>;
export type PbcEmPdf = z.infer<typeof esquemaDoPbcEmPdf>;
