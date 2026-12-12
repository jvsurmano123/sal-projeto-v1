import type { LeitoresDaRegiao } from './composicao';
import { consultorDeExemplo, padroesDeTabelaDeExemplo } from './composicaoDeExemplo';
import type { ConsultorReal } from './composicaoDoConsultor.ts';
import type { PortasDoSuporte } from '../funcionalidades/suporte/portas.ts';
import type { AdaptadoresDoReportarProblema } from '../funcionalidades/reportar-problema/portas.ts';
import { exemplosDoCenario, type ExemplosDoCenario } from './exemplosDoCenario.ts';
import { portasDaEntregaDoCenario, type PortasDaEntrega } from './portasDaEntregaDoCenario.ts';
import { portasDoEstoqueDoCenario, type PortasDoEstoque } from './portasDoEstoqueDoCenario.ts';

export type OpcoesDaComposicao = PortasDaEntrega &
  PortasDoEstoque &
  ExemplosDoCenario & {
    readonly regiao?: LeitoresDaRegiao;
    readonly consultor?: ConsultorReal;
    readonly suporte?: PortasDoSuporte;
    readonly reportarProblema?: AdaptadoresDoReportarProblema;
  };

export function composicaoDeExemploDoCenario(cenario: OpcoesDaComposicao) {
  return {
    exemplos: exemplosDoCenario(cenario),
    consultor: cenario.consultor ?? consultorDeExemplo,
    padroesDeTabela: padroesDeTabelaDeExemplo,
    ...(cenario.regiao === undefined ? {} : { regiao: cenario.regiao }),
    ...(cenario.suporte === undefined ? {} : { suporte: cenario.suporte }),
    ...(cenario.reportarProblema === undefined ? {} : { reportarProblema: cenario.reportarProblema }),
    ...portasDaEntregaDoCenario(cenario),
    ...portasDoEstoqueDoCenario(cenario),
  };
}
