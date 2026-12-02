import { autorizar, type FazendaParaAutorizar, type UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';

export function retirosQueOUsuarioDistribui(
  usuario: UsuarioParaAutorizar,
  fazenda: FazendaParaAutorizar,
  retiros: ReadonlyArray<string>,
): ReadonlyArray<string> {
  return retiros.filter((retiroId) => autorizar(usuario, { tipo: 'lancar_distribuicao', retiroId }, fazenda).ok);
}
