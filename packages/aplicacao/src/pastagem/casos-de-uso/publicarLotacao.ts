import {
  autorizar,
  editarRascunho,
  falha,
  paraDiaDaFazenda,
  publicarRascunho,
  validarRecomendacaoDaLotacao,
  type ErroDaRecomendacaoDaLotacao,
  type ErroDePublicacao,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type {
  DocumentoComRevisao,
  RascunhoDesatualizado,
  RepositorioDeDocumentos,
} from '../../documento-versionado/portas.ts';
import { lerLotacao, type DependenciasDaLotacao, type ErroDaConsultaDaLotacao } from '../lerLotacao.ts';
import type { ConteudoDaLotacao, FazendaDaLotacao } from '../lotacaoConsultada.ts';

export type ComandoDePublicarLotacao = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazenda: FazendaDaLotacao;
};

export type ErroDePublicarLotacao =
  RecusaNaFazenda | ErroDaConsultaDaLotacao | RascunhoDesatualizado | ErroDePublicacao<ErroDaRecomendacaoDaLotacao>;

export type DependenciasDePublicarLotacao = DependenciasDaLotacao & {
  readonly documentos: RepositorioDeDocumentos<ConteudoDaLotacao>;
};

export function criarPublicarLotacao(dependencias: DependenciasDePublicarLotacao) {
  return async function publicarLotacao(
    comando: ComandoDePublicarLotacao,
  ): Promise<Resultado<DocumentoComRevisao<ConteudoDaLotacao>, ErroDePublicarLotacao>> {
    const autorizacao = autorizar(comando.usuario, { tipo: 'publicar_lotacao' }, comando.fazenda);
    if (!autorizacao.ok) {
      return autorizacao;
    }
    const documento = await dependencias.documentos.buscar(comando.fazenda.id);
    if (documento === undefined || documento.rascunho === null) {
      return falha({ codigo: 'sem_rascunho' });
    }
    const { recomendacao, lotacao: doRascunho } = documento.rascunho.conteudo;
    const lotacao = await lerLotacao(dependencias, { fazenda: comando.fazenda, epoca: doRascunho.referencia.epoca });
    if (!lotacao.ok) {
      return lotacao;
    }
    const publicado = publicarRascunho(editarRascunho(documento, { lotacao: lotacao.valor, recomendacao }), {
      dia: paraDiaDaFazenda(dependencias.relogio.agora(), comando.fazenda.fuso),
      versoesUsadas: lotacao.valor.versoesUsadas,
      validar: (conteudo: ConteudoDaLotacao) => validarRecomendacaoDaLotacao(conteudo.recomendacao),
    });
    if (!publicado.ok) return publicado;
    return dependencias.documentos.guardar(comando.fazenda.id, {
      documento: publicado.valor,
      revisaoEsperada: documento.revisao,
    });
  };
}
