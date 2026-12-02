import type { CadastroDoPastoInformado, Resultado, UsuarioParaAutorizar } from '@central/dominio';
import {
  guardarPastoConferido,
  type DependenciasDoCadastroDosPastos,
  type ErroDoCadastroDosPastos,
} from '../cadastroDosPastos.ts';
import type { PastoGuardado } from '../portasDoCadastro.ts';

export type ComandoDeAlterarCadastroDoPasto = CadastroDoPastoInformado & {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly pastoId: string;
};

export function criarAlterarCadastroDoPasto(dependencias: DependenciasDoCadastroDosPastos) {
  return function alterarCadastroDoPasto(
    comando: ComandoDeAlterarCadastroDoPasto,
  ): Promise<Resultado<PastoGuardado, ErroDoCadastroDosPastos>> {
    return guardarPastoConferido(dependencias, { ...comando, pastoNovo: 'nao' });
  };
}
