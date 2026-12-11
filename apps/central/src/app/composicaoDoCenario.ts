import type { LeitoresDaRegiao } from './composicao';
import { consultorDeExemplo, padroesDeTabelaDeExemplo } from './composicaoDeExemplo';
import type { ConsultorReal } from './composicaoDoConsultor.ts';
import { exemplosDoCenario, type ExemplosDoCenario } from './exemplosDoCenario.ts';
import { portasDaEntregaDoCenario, type PortasDaEntrega } from './portasDaEntregaDoCenario.ts';
import { portasDoEstoqueDoCenario, type PortasDoEstoque } from './portasDoEstoqueDoCenario.ts';

type OpcoesDaComposicao = PortasDaEntrega &
  PortasDoEstoque &
  ExemplosDoCenario & { readonly regiao?: LeitoresDaRegiao; readonly consultor?: ConsultorReal };

export function composicaoDeExemploDoCenario(cenario: OpcoesDaComposicao) {
  return {
    exemplos: exemplosDoCenario(cenario),
    consultor: cenario.consultor ?? consultorDeExemplo,
    padroesDeTabela: padroesDeTabelaDeExemplo,
    ...(cenario.regiao === undefined ? {} : { regiao: cenario.regiao }),
    ...portasDaEntregaDoCenario(cenario),
    ...portasDoEstoqueDoCenario(cenario),
  };
}
