import type { CadastroDoPastoInformado, Resultado, UsuarioParaAutorizar } from '@central/dominio';
import type { GeradorDeId } from '../../compartilhado/portas.ts';
import {
  guardarPastoConferido,
  type DependenciasDoCadastroDosPastos,
  type ErroDoCadastroDosPastos,
} from '../cadastroDosPastos.ts';
import type { PastoGuardado } from '../portasDoCadastro.ts';

export type ComandoDeCadastrarPasto = CadastroDoPastoInformado & {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
};

export function criarCadastrarPasto(dependencias: DependenciasDoCadastroDosPastos & { readonly ids: GeradorDeId }) {
  return function cadastrarPasto(
    comando: ComandoDeCadastrarPasto,
  ): Promise<Resultado<PastoGuardado, ErroDoCadastroDosPastos>> {
    return guardarPastoConferido(dependencias, { ...comando, pastoId: dependencias.ids.gerar(), pastoNovo: 'sim' });
  };
}
