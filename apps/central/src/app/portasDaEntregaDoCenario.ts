import type { AdaptadoresDaCentral } from './composicao.ts';

export type PortasDaEntrega = Pick<AdaptadoresDaCentral, 'linksDaEntrega' | 'relatorioDaVisita' | 'fazendaDoDono'>;

export function portasDaEntregaDoCenario(cenario: PortasDaEntrega): PortasDaEntrega {
  return {
    ...(cenario.linksDaEntrega === undefined ? {} : { linksDaEntrega: cenario.linksDaEntrega }),
    ...(cenario.relatorioDaVisita === undefined ? {} : { relatorioDaVisita: cenario.relatorioDaVisita }),
    ...(cenario.fazendaDoDono === undefined ? {} : { fazendaDoDono: cenario.fazendaDoDono }),
  };
}
