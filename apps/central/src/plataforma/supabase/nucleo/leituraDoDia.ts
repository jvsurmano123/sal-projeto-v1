import type { Relogio } from '@central/aplicacao';
import { paraDiaDaFazenda, type Fuso } from '@central/dominio';

export async function lerHojeDaFazenda(
  relogio: Relogio,
  lerFuso: (fazendaId: string) => Promise<Fuso>,
  fazendaId: string,
): Promise<string | null> {
  try {
    return paraDiaDaFazenda(relogio.agora(), await lerFuso(fazendaId));
  } catch {
    return null;
  }
}
