import {
  autorizar,
  validarCalendarioSanitario,
  type CalendarioSanitarioInformado,
  type ErroDoCalendarioSanitario,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { DocumentoComRevisao, RascunhoDesatualizado } from '../../documento-versionado/portas.ts';
import { guardarRascunhoInteiro, type DocumentoDoAno } from '../../documento-versionado/rascunhoInteiro.ts';
import { lerCadastroDoCalendario } from '../cadastroDoCalendario.ts';
import type { LeitorDoCadastroDoCalendarioSanitario, RepositorioDoCalendarioSanitario } from '../portas.ts';

export type ComandoDeSalvarRascunhoDoCalendarioSanitario = DocumentoDoAno & {
  readonly usuario: UsuarioParaAutorizar;
  readonly calendario: CalendarioSanitarioInformado;
};

export type ErroDeSalvarRascunhoDoCalendarioSanitario =
  RecusaNaFazenda | FalhaDeConexao | ErroDoCalendarioSanitario | RascunhoDesatualizado;

export type DependenciasDoCalendarioSanitario = {
  readonly calendarios: RepositorioDoCalendarioSanitario;
  readonly cadastro: LeitorDoCadastroDoCalendarioSanitario;
};

export function criarSalvarRascunhoDoCalendarioSanitario(dependencias: DependenciasDoCalendarioSanitario) {
  return async function salvarRascunhoDoCalendarioSanitario(
    comando: ComandoDeSalvarRascunhoDoCalendarioSanitario,
  ): Promise<Resultado<DocumentoComRevisao<CalendarioSanitarioInformado>, ErroDeSalvarRascunhoDoCalendarioSanitario>> {
    const autorizado = autorizar(comando.usuario, { tipo: 'editar_calendario_sanitario' }, { id: comando.fazendaId });
    if (!autorizado.ok) return autorizado;
    const cadastro = await lerCadastroDoCalendario(dependencias.cadastro, comando.fazendaId);
    if (!cadastro.ok) return cadastro;
    const calendario = validarCalendarioSanitario(comando.calendario, cadastro.valor);
    if (!calendario.ok) return calendario;
    return guardarRascunhoInteiro(dependencias.calendarios, comando, calendario.valor);
  };
}
