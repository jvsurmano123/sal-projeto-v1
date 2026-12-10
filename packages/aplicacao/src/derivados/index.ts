export type {
  DependenciasDoMotorDeDerivados,
  FatoDeAvisoGravado,
  FazendaDoMotor,
  FontesDosAlertas,
  LeitorDaFazendaDoMotor,
  LeitorDoNps,
  RepositorioDosAlertasDoMotor,
  RepositorioDosFatosDeAviso,
} from './portas.ts';
export {
  criarRecalcularDerivados,
  type ComandoDeRecalcularDerivados,
  type ErroDoRecalculo,
  type ResumoDoRecalculo,
} from './recalcularDerivados.ts';
