import type { CenarioDaCentral } from './cenarioDeTeste.tsx';
import { consultorDeExemplo, exemplosDaCentral, padroesDeTabelaDeExemplo } from './composicaoDeExemplo';
import { portasDaEntregaDoCenario } from './portasDaEntregaDoCenario.ts';
import { portasDoEstoqueDoCenario } from './portasDoEstoqueDoCenario.ts';

export function composicaoDeExemploDoCenario(cenario: CenarioDaCentral) {
  return {
    exemplos: exemplosDaCentral,
    consultor: cenario.consultor ?? consultorDeExemplo,
    padroesDeTabela: padroesDeTabelaDeExemplo,
    ...(cenario.regiao === undefined ? {} : { regiao: cenario.regiao }),
    ...portasDaEntregaDoCenario(cenario),
    ...portasDoEstoqueDoCenario(cenario),
  };
}
