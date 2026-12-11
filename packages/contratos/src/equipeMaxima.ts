import { ehPapelNaEquipeMaxima, type PapelNaEquipeMaxima } from '@central/dominio';
import { z } from 'zod';

const papel = z.string().refine((valor): valor is PapelNaEquipeMaxima => ehPapelNaEquipeMaxima(valor));

export const esquemaDoPedidoDaEquipeMaxima = z.strictObject({
  chave: z.uuid(),
  usuarioId: z.uuid(),
  comando: z.discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('desativar') }),
    z.strictObject({ tipo: z.literal('reativar') }),
    z.strictObject({ tipo: z.literal('trocar_papel'), papel, regiaoId: z.uuid().nullable() }),
    z.strictObject({ tipo: z.literal('trocar_regiao'), regiaoId: z.uuid() }),
  ]),
});

export type PedidoDaEquipeMaxima = z.infer<typeof esquemaDoPedidoDaEquipeMaxima>;

export const esquemaDaCarteiraLiberadaDaEquipeMaxima = z.object({
  clientes: z.int().min(0),
  paraGestor: z.int().min(0),
  paraDiretoria: z.int().min(0),
});

export type CarteiraLiberadaDaEquipeMaxima = z.infer<typeof esquemaDaCarteiraLiberadaDaEquipeMaxima>;
