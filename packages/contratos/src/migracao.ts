import { CATEGORIAS_ANIMAIS } from '@central/dominio';
import { z } from 'zod';

export const esquemaDeConcluirRevisaoDaImportacao = z.strictObject({ fazendaId: z.uuid() });

export const esquemaDaRevisaoDaImportacaoConcluida = z.strictObject({
  fazendaId: z.uuid(),
  revisorId: z.uuid(),
  concluidaEm: z.iso.datetime(),
});

export type ConcluirRevisaoDaImportacao = z.infer<typeof esquemaDeConcluirRevisaoDaImportacao>;
export type RevisaoDaImportacaoConcluidaNaResposta = z.infer<typeof esquemaDaRevisaoDaImportacaoConcluida>;

const textoOuNulo = z.string().nullable();

export const esquemaDoRelatorioDaImportacao = z.object({
  fuso: z.string(),
  total_de_lotes: z.number(),
  total_de_pastos: z.number(),
  lotes: z.array(
    z.object({
      lote_id: z.uuid(),
      nome: z.string(),
      motivo: z.string(),
      sexo: textoOuNulo,
      cabecas: z.number(),
      peso_medio_kg: z.number().nullable(),
      pasto: textoOuNulo,
      suplemento: textoOuNulo,
      categoria: z.enum(CATEGORIAS_ANIMAIS).nullable().catch(null),
      revisor: textoOuNulo,
      revisado_em: textoOuNulo,
    }),
  ),
  pastos: z.array(
    z.object({
      pasto_id: z.uuid(),
      nome: z.string(),
      retiro: z.string(),
      area_ha: z.number().nullable(),
      aee_fracao: z.number().nullable(),
      forrageira: textoOuNulo,
      revisor: textoOuNulo,
      revisado_em: textoOuNulo,
    }),
  ),
  conclusao: z.object({ revisor: z.string(), concluida_em: z.string() }).nullable(),
});

export type RelatorioLidoDaImportacao = z.infer<typeof esquemaDoRelatorioDaImportacao>;
