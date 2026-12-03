import { z } from 'zod';

export const TAMANHO_MAXIMO_DA_FOTO_EM_BASE64 = 2_796_204;

export const esquemaDeGuardarFoto = z.strictObject({
  id: z.uuid(),
  fazendaId: z.uuid(),
  eventoId: z.uuid(),
  tiradaEm: z.iso.datetime({ offset: true }),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  precisaoM: z.number().min(0).nullable(),
  jpegBase64: z.base64().min(1).max(TAMANHO_MAXIMO_DA_FOTO_EM_BASE64),
});

export const esquemaDaFotoGuardada = z.strictObject({
  caminho: z.string().min(1),
  repeticao: z.enum(['primeira_vez', 'ja_guardada']),
});

export type GuardarFoto = z.infer<typeof esquemaDeGuardarFoto>;
export type FotoGuardadaNaResposta = z.infer<typeof esquemaDaFotoGuardada>;
