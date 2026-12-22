import { FORMAS_DA_MEDIDA, LIMITE_DA_MEDIDA, SENTIDOS_DO_ALVO } from '@central/dominio';
import { z } from 'zod';
import { decimal } from './decimal.ts';

const TAMANHO_DA_UNIDADE = 40;
const MEDIDAS_POR_ITEM = 300;

export const valorDaMedida = decimal(2, LIMITE_DA_MEDIDA);

export const medidaDoItemDoRoteiro = z.strictObject({
  forma: z.enum(FORMAS_DA_MEDIDA),
  unidade: z.string().trim().max(TAMANHO_DA_UNIDADE),
  alvo: z.strictObject({ sentido: z.enum(SENTIDOS_DO_ALVO), valor: valorDaMedida }).nullable(),
});

export const medidasParaGravar = z
  .array(z.strictObject({ pastoId: z.uuid().nullable(), valor: valorDaMedida }))
  .max(MEDIDAS_POR_ITEM);

export const medidasGravadas = z.array(z.object({ pastoId: z.string().nullable(), valor: z.number() }));
