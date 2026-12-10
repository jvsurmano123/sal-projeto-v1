export type {
  DependenciasDoMotorDeDerivados,
  FatoDeAvisoGravado,
  FazendaDoMotor,
  FontesDaSaude,
  FontesDosAlertas,
  LeitorDaFazendaDoMotor,
  LeitorDaSaudeDoMotor,
  LeitorDoNps,
  RepositorioDaSaude,
  RepositorioDosAlertasDoMotor,
  RepositorioDosFatosDeAviso,
  SaudeGravada,
} from './portas.ts';
export {
  criarRecalcularDerivados,
  type ComandoDeRecalcularDerivados,
  type ErroDoRecalculo,
  type ResumoDoRecalculo,
} from './recalcularDerivados.ts';
