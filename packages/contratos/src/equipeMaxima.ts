import { ehPapelNaEquipeMaxima, TAMANHO_MAXIMO_DO_NOME_DA_REGIAO, type PapelNaEquipeMaxima } from '@central/dominio';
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

const nomeDaRegiao = z.string().trim().min(1).max(TAMANHO_MAXIMO_DO_NOME_DA_REGIAO);

export const esquemaDoPedidoDaRegiao = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('criar'), id: z.uuid(), nome: nomeDaRegiao }),
  z.strictObject({ tipo: z.literal('renomear'), id: z.uuid(), nome: nomeDaRegiao }),
]);

export type PedidoDaRegiao = z.infer<typeof esquemaDoPedidoDaRegiao>;

export const esquemaDaRegiaoGravada = z.strictObject({ id: z.uuid() });

export type RegiaoGravada = z.infer<typeof esquemaDaRegiaoGravada>;
