import type { CenarioDaCentral } from './cenarioDeTeste.tsx';
import { consultorDeExemplo, exemplosDaCentral, padroesDeTabelaDeExemplo } from './composicaoDeExemplo';

export function composicaoDeExemploDoCenario(cenario: CenarioDaCentral) {
  return {
    exemplos: exemplosDaCentral,
    consultor: cenario.consultor ?? consultorDeExemplo,
    padroesDeTabela: padroesDeTabelaDeExemplo,
    ...(cenario.regiao === undefined ? {} : { regiao: cenario.regiao }),
    ...(cenario.servidorDoCampo === undefined ? {} : { servidorDoCampo: cenario.servidorDoCampo }),
    ...(cenario.comandosDoCliente === undefined ? {} : { comandosDoCliente: cenario.comandosDoCliente }),
    ...(cenario.fazendaDoDono === undefined ? {} : { fazendaDoDono: cenario.fazendaDoDono }),
  };
}
