import type { LeitoresDaRegiao } from './composicao';
import { consultorDeExemplo, exemplosDaCentral, padroesDeTabelaDeExemplo } from './composicaoDeExemplo';
import type { ConsultorReal } from './composicaoDoConsultor.ts';
import { portasDaEntregaDoCenario, type PortasDaEntrega } from './portasDaEntregaDoCenario.ts';
import { portasDoEstoqueDoCenario, type PortasDoEstoque } from './portasDoEstoqueDoCenario.ts';

type OpcoesDaComposicao = PortasDaEntrega &
  PortasDoEstoque & { readonly regiao?: LeitoresDaRegiao; readonly consultor?: ConsultorReal };

export function composicaoDeExemploDoCenario(cenario: OpcoesDaComposicao) {
  return {
    exemplos: exemplosDaCentral,
    consultor: cenario.consultor ?? consultorDeExemplo,
    padroesDeTabela: padroesDeTabelaDeExemplo,
    ...(cenario.regiao === undefined ? {} : { regiao: cenario.regiao }),
    ...portasDaEntregaDoCenario(cenario),
    ...portasDoEstoqueDoCenario(cenario),
  };
}
