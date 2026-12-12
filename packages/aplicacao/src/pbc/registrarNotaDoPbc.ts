import {
  autorizarNotaDoPbc,
  validarNotaDoPbc,
  type NotaDoPbcInvalida,
  type RecusaDaNotaDoPbc,
  type Resultado,
  type UsuarioParaAutorizar,
  type VisibilidadeDaNotaDoPbc,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { ChaveReutilizada, Gravacao } from '../pastagem/portasDoCadastro.ts';

export type NotaDoPbcParaGravar = {
  readonly chave: string;
  readonly fazendaId: string;
  readonly autorId: string;
  readonly indicador: string | null;
  readonly texto: string;
  readonly visibilidade: VisibilidadeDaNotaDoPbc;
};

export type NotaDoPbcGravada = {
  readonly id: string;
  readonly fazendaId: string;
  readonly indicador: string | null;
  readonly texto: string;
  readonly visibilidade: VisibilidadeDaNotaDoPbc;
  readonly autor: string;
  readonly registradaEm: string;
};

export type RepositorioDasNotasDoPbc = {
  readonly registrarNotaDoPbc: (nota: NotaDoPbcParaGravar) => Gravacao<NotaDoPbcGravada, RecusaDaNotaDoPbc>;
};

export type ComandoDeRegistrarNotaDoPbc = {
  readonly chave: string;
  readonly fazendaId: string;
  readonly indicador: string | null;
  readonly texto: string;
  readonly visibilidade: string;
  readonly usuario: UsuarioParaAutorizar;
};

export type ErroDeRegistrarNotaDoPbc = RecusaDaNotaDoPbc | NotaDoPbcInvalida | FalhaDeConexao | ChaveReutilizada;

export function criarRegistrarNotaDoPbc({ gravacao }: { readonly gravacao: RepositorioDasNotasDoPbc }) {
  return async function registrarNotaDoPbc(
    comando: ComandoDeRegistrarNotaDoPbc,
  ): Promise<Resultado<NotaDoPbcGravada, ErroDeRegistrarNotaDoPbc>> {
    const autorizado = autorizarNotaDoPbc(comando.usuario, comando.fazendaId);
    if (!autorizado.ok) return autorizado;
    const valida = validarNotaDoPbc(comando);
    if (!valida.ok) return valida;
    return gravacao.registrarNotaDoPbc({
      chave: comando.chave,
      fazendaId: comando.fazendaId,
      autorId: comando.usuario.id,
      ...valida.valor,
    });
  };
}
