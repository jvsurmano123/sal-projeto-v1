import { diaNaFazenda, fotoComNaoRefletidos, type NaoRefletido, type PacoteDoCampo } from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { CofreDoCampo, ItemDaFila } from './portas.ts';

export type CampoNoAparelho = {
  readonly foto: PacoteDoCampo;
  readonly fila: ReadonlyArray<ItemDaFila>;
  readonly naoRefletidos: ReadonlyArray<NaoRefletido>;
  readonly hoje: string;
  readonly baixadoEm: string;
  readonly preparo?: unknown;
};

export type DependenciasDeLerCampo = { readonly cofre: CofreDoCampo; readonly relogio: Relogio };

export function criarLerCampo({ cofre, relogio }: DependenciasDeLerCampo) {
  return async (fazendaId: string): Promise<CampoNoAparelho | null> => {
    const pacote = await cofre.lerPacote(fazendaId);
    if (pacote === null) return null;
    const fila = await cofre.lerFila(fazendaId);
    return {
      ...fotoComNaoRefletidos(pacote, fila),
      fila,
      hoje: diaNaFazenda(relogio.agora(), pacote.fuso),
      baixadoEm: pacote.geradoEm,
      preparo: pacote.preparo,
    };
  };
}
