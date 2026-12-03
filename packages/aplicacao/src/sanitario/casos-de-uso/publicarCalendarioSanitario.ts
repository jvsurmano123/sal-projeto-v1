import {
  autorizar,
  falha,
  paraDiaDaFazenda,
  publicarRascunho,
  validarCalendarioSanitario,
  VERSAO_REGRA_DO_CALENDARIO_SANITARIO,
  type CalendarioSanitarioInformado,
  type ErroDePublicacao,
  type ErroDoCalendarioSanitario,
  type Fuso,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { DocumentoComRevisao, RascunhoDesatualizado } from '../../documento-versionado/portas.ts';
import { lerCadastroDoCalendario } from '../cadastroDoCalendario.ts';
import type { DependenciasDoCalendarioSanitario } from './salvarRascunhoDoCalendarioSanitario.ts';

export type ComandoDePublicarCalendarioSanitario = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly ano: number;
  readonly fusoDaFazenda: Fuso;
};

export type ErroDePublicarCalendarioSanitario =
  RecusaNaFazenda | FalhaDeConexao | RascunhoDesatualizado | ErroDePublicacao<ErroDoCalendarioSanitario>;

export type DependenciasDePublicarCalendarioSanitario = DependenciasDoCalendarioSanitario & {
  readonly relogio: Relogio;
};

export function criarPublicarCalendarioSanitario(dependencias: DependenciasDePublicarCalendarioSanitario) {
  return async function publicarCalendarioSanitario(
    comando: ComandoDePublicarCalendarioSanitario,
  ): Promise<Resultado<DocumentoComRevisao<CalendarioSanitarioInformado>, ErroDePublicarCalendarioSanitario>> {
    const { fazendaId, ano } = comando;
    const autorizado = autorizar(comando.usuario, { tipo: 'publicar_calendario_sanitario' }, { id: fazendaId });
    if (!autorizado.ok) return autorizado;
    const documento = await dependencias.calendarios.buscar(fazendaId, ano);
    if (documento?.rascunho === null || documento === undefined) return falha({ codigo: 'sem_rascunho' });
    const cadastro = await lerCadastroDoCalendario(dependencias.cadastro, fazendaId);
    if (!cadastro.ok) return cadastro;
    const publicado = publicarRascunho(documento, {
      dia: paraDiaDaFazenda(dependencias.relogio.agora(), comando.fusoDaFazenda),
      versoesUsadas: {
        padroes: [{ tipo: 'categorias', numero: cadastro.valor.versaoDasCategorias }],
        regra: VERSAO_REGRA_DO_CALENDARIO_SANITARIO,
      },
      validar: (calendario: CalendarioSanitarioInformado) => validarCalendarioSanitario(calendario, cadastro.valor),
    });
    if (!publicado.ok) return publicado;
    return dependencias.calendarios.guardar(fazendaId, ano, {
      documento: publicado.valor,
      revisaoEsperada: documento.revisao,
    });
  };
}
