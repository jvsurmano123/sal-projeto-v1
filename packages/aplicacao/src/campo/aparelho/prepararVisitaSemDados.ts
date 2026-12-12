import { pacoteSemDados } from '@central/dominio';
import type { CofreDoCampo } from './portas.ts';

export type FazendaSemDados = { readonly fazendaId: string; readonly nome: string; readonly fuso: string };

export function criarPrepararVisitaSemDados({ cofre }: { readonly cofre: CofreDoCampo }) {
  return async ({ fazendaId, nome, fuso }: FazendaSemDados): Promise<void> => {
    if ((await cofre.lerPacote(fazendaId)) !== null) return;
    await cofre.guardarPacote(pacoteSemDados(fazendaId, nome, fuso));
  };
}
