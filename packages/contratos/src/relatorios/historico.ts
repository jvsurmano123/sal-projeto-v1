import { z } from 'zod';
import { texto } from '../campo/valores.ts';

export const SAIDAS_DO_RELATORIO = ['auditoria', 'desvios'] as const;

export const esquemaDoPedidoDeRelatorio = z.strictObject({
  fazendaId: z.uuid(),
  saida: z.enum(SAIDAS_DO_RELATORIO),
  inicio: z.iso.date(),
  fim: z.iso.date(),
});

export const esquemaDoRelatorioDoHistorico = z.strictObject({
  nome: texto,
  pdfEmBase64: texto,
  linhas: z.number().int().min(0),
});

export type PedidoDeRelatorio = z.infer<typeof esquemaDoPedidoDeRelatorio>;
export type SaidaDoRelatorio = PedidoDeRelatorio['saida'];
export type RelatorioDoHistoricoNaResposta = z.infer<typeof esquemaDoRelatorioDoHistorico>;
