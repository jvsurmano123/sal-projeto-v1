import { z } from 'zod';

export const esquemaDeConcluirRevisaoDaImportacao = z.strictObject({ fazendaId: z.uuid() });

export const esquemaDaRevisaoDaImportacaoConcluida = z.strictObject({
  fazendaId: z.uuid(),
  revisorId: z.uuid(),
  concluidaEm: z.iso.datetime(),
});

export type ConcluirRevisaoDaImportacao = z.infer<typeof esquemaDeConcluirRevisaoDaImportacao>;
export type RevisaoDaImportacaoConcluidaNaResposta = z.infer<typeof esquemaDaRevisaoDaImportacaoConcluida>;
