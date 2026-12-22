import type { LeitoresDaRegiao } from './composicao';
import type { ConsultorReal } from './composicaoDoConsultor.ts';
import type { PortasDoSuporte } from '../funcionalidades/suporte/portas.ts';
import type { AdaptadoresDoReportarProblema } from '../funcionalidades/reportar-problema/portas.ts';
import type { LigacaoDosSocios } from '../funcionalidades/cliente-cadastro/portas.ts';
import { consultorDeExemplo, criarSociosDoClienteEmMemoria, padroesDeTabelaDeExemplo } from './composicaoDeExemplo';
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
    readonly sociosDoCliente?: LigacaoDosSocios;
    readonly campoGuardado?: () => Promise<boolean>;
  };

export function composicaoDeExemploDoCenario(cenario: OpcoesDaComposicao) {
  return {
    exemplos: exemplosDoCenario(cenario),
    consultor: cenario.consultor ?? consultorDeExemplo,
    padroesDeTabela: padroesDeTabelaDeExemplo,
    sociosDoCliente: cenario.sociosDoCliente ?? criarSociosDoClienteEmMemoria(),
    ...(cenario.campoGuardado === undefined ? {} : { campoGuardado: cenario.campoGuardado }),
    ...(cenario.regiao === undefined ? {} : { regiao: cenario.regiao }),
    ...(cenario.suporte === undefined ? {} : { suporte: cenario.suporte }),
    ...(cenario.reportarProblema === undefined ? {} : { reportarProblema: cenario.reportarProblema }),
    ...portasDaEntregaDoCenario(cenario),
    ...portasDoEstoqueDoCenario(cenario),
  };
}
