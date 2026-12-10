import type { ContextoDoErro } from '@central/aplicacao';

export type PartidaDaRota = {
  readonly handle: unknown;
  readonly params: Readonly<Record<string, string | undefined>>;
};

type ComPrancheta = { readonly prancheta: string };

const SEGMENTO_DA_FAZENDA = /\/fazendas\/([^/?#]+)/;

export function contextoDaRota(partidas: ReadonlyArray<PartidaDaRota>, caminho: string): ContextoDoErro {
  const tela = pranchetaDaRota(partidas);
  const fazendaId = fazendaDaRota(partidas) ?? fazendaIdDoCaminho(caminho);
  return {
    ...(tela === undefined ? {} : { tela }),
    ...(fazendaId === undefined ? {} : { fazendaId }),
  };
}

function pranchetaDaRota(partidas: ReadonlyArray<PartidaDaRota>): string | undefined {
  const ultima = partidas
    .map((partida) => partida.handle)
    .filter(temPrancheta)
    .at(-1);
  return ultima?.prancheta;
}

function fazendaDaRota(partidas: ReadonlyArray<PartidaDaRota>): string | undefined {
  return partidas
    .map((partida) => partida.params['fazendaId'])
    .filter((fazendaId) => fazendaId !== undefined)
    .at(-1);
}

export function fazendaIdDoCaminho(caminho: string): string | undefined {
  return SEGMENTO_DA_FAZENDA.exec(caminho)?.[1];
}

function temPrancheta(handle: unknown): handle is ComPrancheta {
  return typeof handle === 'object' && handle !== null && 'prancheta' in handle && typeof handle.prancheta === 'string';
}
