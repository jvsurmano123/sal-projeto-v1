import {
  autorizar,
  sucesso,
  type DocumentoVersionado,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { RepositorioDeDocumentos } from '../../documento-versionado/portas.ts';
import type { ConteudoDaLotacao, FazendaDaLotacao } from '../lotacaoConsultada.ts';

export type ComandoDeAbrirDocumentoDaLotacao = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazenda: Pick<FazendaDaLotacao, 'id'>;
};

export type DocumentoDaLotacao = DocumentoVersionado<ConteudoDaLotacao> | undefined;

export type DependenciasDeAbrirDocumentoDaLotacao = {
  readonly documentos: RepositorioDeDocumentos<ConteudoDaLotacao>;
};

export function criarAbrirDocumentoDaLotacao(dependencias: DependenciasDeAbrirDocumentoDaLotacao) {
  return async function abrirDocumentoDaLotacao(
    comando: ComandoDeAbrirDocumentoDaLotacao,
  ): Promise<Resultado<DocumentoDaLotacao, RecusaNaFazenda>> {
    const autorizacao = autorizar(comando.usuario, { tipo: 'ver_a_fazenda' }, comando.fazenda);
    if (!autorizacao.ok) {
      return autorizacao;
    }
    return sucesso(await dependencias.documentos.buscar(comando.fazenda.id));
  };
}
