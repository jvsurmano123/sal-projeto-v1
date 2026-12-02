import {
  autorizar,
  criarDocumentoVersionado,
  editarRascunho,
  sucesso,
  type DocumentoVersionado,
  type RecomendacaoDaLotacao,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { RepositorioDeDocumentos } from '../../documento-versionado/portas.ts';
import type { ConteudoDaLotacao } from '../lotacaoConsultada.ts';
import {
  lerLotacao,
  type DependenciasDaLotacao,
  type ErroDaConsultaDaLotacao,
  type PedidoDeLotacao,
} from '../lerLotacao.ts';

export type ComandoDeSalvarRecomendacaoDaLotacao = PedidoDeLotacao & {
  readonly usuario: UsuarioParaAutorizar;
  readonly recomendacao: RecomendacaoDaLotacao;
};

export type ErroDeSalvarRecomendacaoDaLotacao = RecusaNaFazenda | ErroDaConsultaDaLotacao;

export type DependenciasDeSalvarRecomendacaoDaLotacao = DependenciasDaLotacao & {
  readonly documentos: RepositorioDeDocumentos<ConteudoDaLotacao>;
};

export function criarSalvarRecomendacaoDaLotacao(dependencias: DependenciasDeSalvarRecomendacaoDaLotacao) {
  return async function salvarRecomendacaoDaLotacao(
    comando: ComandoDeSalvarRecomendacaoDaLotacao,
  ): Promise<Resultado<DocumentoVersionado<ConteudoDaLotacao>, ErroDeSalvarRecomendacaoDaLotacao>> {
    const autorizacao = autorizar(comando.usuario, { tipo: 'editar_lotacao' }, comando.fazenda);
    if (!autorizacao.ok) {
      return autorizacao;
    }
    const lotacao = await lerLotacao(dependencias, comando);
    if (!lotacao.ok) {
      return lotacao;
    }
    const conteudo = { lotacao: lotacao.valor, recomendacao: comando.recomendacao };
    const existente = await dependencias.documentos.buscar(comando.fazenda.id);
    const documento =
      existente === undefined ? criarDocumentoVersionado(conteudo) : editarRascunho(existente, conteudo);
    await dependencias.documentos.guardar(comando.fazenda.id, documento);
    return sucesso(documento);
  };
}
