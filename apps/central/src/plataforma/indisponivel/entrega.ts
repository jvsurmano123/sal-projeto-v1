import { falha } from '@central/dominio';
import type { EntregaDoRelatorioDaVisita, LinksDaEntrega } from '../../funcionalidades/entrega/portas.ts';

const INDISPONIVEL = { codigo: 'indisponivel' } as const;

export const linksDaEntregaIndisponiveis: LinksDaEntrega = {
  gerar: () => Promise.resolve(falha(INDISPONIVEL)),
  renovar: () => Promise.resolve(falha(INDISPONIVEL)),
  revogar: () => Promise.resolve(falha(INDISPONIVEL)),
};

export const relatorioDaVisitaIndisponivel: EntregaDoRelatorioDaVisita = {
  ler: () => Promise.resolve(falha(INDISPONIVEL)),
  entregar: () => Promise.resolve(falha(INDISPONIVEL)),
};
