import {
  autorizar,
  falha,
  paraDiaDaFazenda,
  publicarRascunho,
  validarRecomendacaoDaLotacao,
  type DocumentoVersionado,
  type ErroDaRecomendacaoDaLotacao,
  type ErroDePublicacao,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { RepositorioDeDocumentos } from '../../documento-versionado/portas.ts';
import type { ConteudoDaLotacao, FazendaDaLotacao } from '../lotacaoConsultada.ts';

export type ComandoDePublicarLotacao = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazenda: FazendaDaLotacao;
};

export type ErroDePublicarLotacao = RecusaNaFazenda | ErroDePublicacao<ErroDaRecomendacaoDaLotacao>;

export type DependenciasDePublicarLotacao = {
  readonly documentos: RepositorioDeDocumentos<ConteudoDaLotacao>;
  readonly relogio: Relogio;
};

export function criarPublicarLotacao(dependencias: DependenciasDePublicarLotacao) {
  return async function publicarLotacao(
    comando: ComandoDePublicarLotacao,
  ): Promise<Resultado<DocumentoVersionado<ConteudoDaLotacao>, ErroDePublicarLotacao>> {
    const autorizacao = autorizar(comando.usuario, { tipo: 'publicar_lotacao' }, comando.fazenda);
    if (!autorizacao.ok) {
      return autorizacao;
    }
    const documento = await dependencias.documentos.buscar(comando.fazenda.id);
    if (documento === undefined || documento.rascunho === null) {
      return falha({ codigo: 'sem_rascunho' });
    }
    const publicado = publicarRascunho(documento, {
      dia: paraDiaDaFazenda(dependencias.relogio.agora(), comando.fazenda.fuso),
      versoesUsadas: documento.rascunho.conteudo.lotacao.versoesUsadas,
      validar: (conteudo: ConteudoDaLotacao) => validarRecomendacaoDaLotacao(conteudo.recomendacao),
    });
    if (publicado.ok) {
      await dependencias.documentos.guardar(comando.fazenda.id, publicado.valor);
    }
    return publicado;
  };
}
