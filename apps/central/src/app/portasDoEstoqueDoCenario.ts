import type { AdaptadoresDaCentral } from './composicao.ts';

export type PortasDoEstoque = Pick<AdaptadoresDaCentral, 'servidorDoCampo' | 'comandosDoCliente'>;

export function portasDoEstoqueDoCenario(cenario: PortasDoEstoque): PortasDoEstoque {
  return {
    ...(cenario.servidorDoCampo === undefined ? {} : { servidorDoCampo: cenario.servidorDoCampo }),
    ...(cenario.comandosDoCliente === undefined ? {} : { comandosDoCliente: cenario.comandosDoCliente }),
  };
}
