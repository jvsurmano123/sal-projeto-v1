export { condicoesDeAlertaComOPadrao, condicoesDeAlertaDaFazenda, reconciliarAlertasDaFazenda } from './alertas.ts';
export {
  notaDaRotina,
  notaDaSatisfacao,
  notaDosAlertas,
  notaDosResultados,
  notasDosComponentes,
  type AcaoAbertaParaSaude,
  type AlertaAbertoParaSaude,
  type EntradaDosComponentesDaSaude,
  type IndicadorRealizado,
} from './componentesDaSaude.ts';
export {
  AREA_DO_INDICADOR_DE_META,
  areasDaSaude,
  indicadoresDaSaude,
  PESO_DO_INDICADOR_NA_SAUDE,
  type IndicadorDeMetaParaSaude,
} from './indicadoresDaSaude.ts';
export { padraoDaSaudeDeConteudo, PADRAO_DA_SAUDE_INICIAL, type PadraoDaSaude } from './padraoDaSaude.ts';
export {
  AREAS_DA_SAUDE,
  areasDosIndicadores,
  calcularSaudeDoCliente,
  COMPONENTES_DA_SAUDE,
  DIAS_DE_IMPLANTACAO,
  estadoDaArea,
  FAIXAS_INICIAIS_DA_SAUDE,
  NOTA_MAXIMA,
  PARAMETROS_INICIAIS_DA_SAUDE,
  PESOS_INICIAIS_DA_SAUDE,
  piorEstadoDaArea,
  piorFaixaDaSaude,
  VERSAO_REGRA_DA_SAUDE,
  type AreaDaSaude,
  type AreasDaSaude,
  type ComponenteDaSaude,
  type EntradaDaSaudeDoCliente,
  type EstadoDaArea,
  type EstadoDoIndicador,
  type EstadoDaSaude,
  type FaixaDaSaude,
  type FaixasDaSaude,
  type NotasDosComponentes,
  type ParametrosDaSaude,
  type PesosDaSaude,
  type SaudeDoCliente,
  type SituacaoDaSaude,
} from './saude.ts';
export {
  DIAS_DO_LEMBRETE_DO_NPS,
  DIAS_SEM_LANCAMENTO_PADRAO,
  formatarDiaBrasileiro,
  trimestreDaFazenda,
} from './datas.ts';
export { podeLembrarDoNps, npsSemResposta, transferenciaSemResposta, type ClienteDoNps } from './ganchos.ts';
export {
  ORIGEM_DO_LANCAMENTO_DO_CAMPO,
  SITUACOES_QUE_CONTAM_COMO_LANCAMENTO_DO_CAMPO,
  TIPOS_DE_VISITA_DA_MAXIMA,
  contaComoLancamentoDoCampo,
  ultimoLancamentoDoCampo,
  type EventoDoCampoParaUltimoLancamento,
  type UltimoLancamentoDoCampo,
} from './lancamentosDoCampo.ts';
export {
  aplicarAjustesDaRotina,
  aplicarAjustesDosLimites,
  aplicarAjustesDosPrazos,
  limitesDaRotinaDoPadrao,
  limitesDoPadraoDeAlertas,
  prazosDasEntregasDoPadrao,
  SEM_LIMITES_DA_ROTINA,
} from './limites.ts';
export { entregasAtrasadas } from './regras/entregas.ts';
export {
  DIAS_PARA_A_ENTREGA_A_VENCER,
  entregasDoMes,
  type EntregaDoMes,
  type FazendaParaEntregasDoMes,
  type TipoDaEntregaDoMes,
} from './regras/entregasDoMes.ts';
export * from './tipos.ts';
