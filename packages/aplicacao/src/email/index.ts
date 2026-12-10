export type {
  DependenciasDoEmail,
  ErroDeEnviarEmail,
  EnvioDeEmail,
  PedidoDeEmail,
} from './casos-de-uso/enviarEmail.ts';
export { criarEnviarEmail, MARGEM_DO_RESUMO } from './casos-de-uso/enviarEmail.ts';
export type { ConviteEnviado, DependenciasDoConvitePorEmail } from './casos-de-uso/enviarConvitePorEmail.ts';
export { criarEnviarConvitePorEmail } from './casos-de-uso/enviarConvitePorEmail.ts';
export { type DadosDoEmailDeConvite, montarEmailDoConvite } from './modeloDoConvite.ts';
export type { EnviadorDeEmail, ErroDeEnvioDeEmail } from './portas.ts';
