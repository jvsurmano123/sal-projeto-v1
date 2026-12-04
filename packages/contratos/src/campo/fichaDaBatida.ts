import { z } from 'zod';
import { texto, textoOuNulo } from './valores.ts';

export const esquemaDeFichaDaBatida = z.strictObject({
  fazendaId: z.uuid(),
  nomeDaFazenda: texto,
  dia: z.iso.date(),
  suplemento: texto,
  formula: texto,
  sacos: z.number().int().positive(),
  ingredientes: z.array(z.strictObject({ nome: texto, quilos: z.number().positive() })),
  observacao: textoOuNulo,
  responsavel: texto,
});

export const esquemaDaFichaDaBatida = z.strictObject({ nome: texto, pdfEmBase64: texto });

export type FichaDaBatida = z.infer<typeof esquemaDeFichaDaBatida>;
export type FichaDaBatidaNaResposta = z.infer<typeof esquemaDaFichaDaBatida>;
