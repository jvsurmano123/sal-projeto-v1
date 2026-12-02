import {
  autorizar,
  falha,
  paraDiaDaFazenda,
  publicarRascunho,
  validarRecomendacaoDoPlanejamentoForrageiro,
  type DocumentoVersionado,
  type ErroDaRecomendacaoDoPlanejamentoForrageiro,
  type ErroDePublicacao,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { PedidoDePlanejamentoForrageiro } from '../lerPlanejamentoForrageiro.ts';
import type { ConteudoDoPlanejamentoForrageiro } from '../planejamentoForrageiroConsultado.ts';
import type { RepositorioDePlanejamentosForrageiros } from '../portas.ts';

export type ComandoDePublicarPlanejamentoForrageiro = PedidoDePlanejamentoForrageiro & {
  readonly usuario: UsuarioParaAutorizar;
};

export type ErroDePublicarPlanejamentoForrageiro =
  RecusaNaFazenda | ErroDePublicacao<ErroDaRecomendacaoDoPlanejamentoForrageiro>;

export type DependenciasDePublicarPlanejamentoForrageiro = {
  readonly planejamentos: RepositorioDePlanejamentosForrageiros;
  readonly relogio: Relogio;
};

export function criarPublicarPlanejamentoForrageiro(dependencias: DependenciasDePublicarPlanejamentoForrageiro) {
  return async function publicarPlanejamentoForrageiro(
    comando: ComandoDePublicarPlanejamentoForrageiro,
  ): Promise<Resultado<DocumentoVersionado<ConteudoDoPlanejamentoForrageiro>, ErroDePublicarPlanejamentoForrageiro>> {
    const autorizacao = autorizar(comando.usuario, { tipo: 'publicar_planejamento_forrageiro' }, comando.fazenda);
    if (!autorizacao.ok) {
      return autorizacao;
    }
    const documento = await dependencias.planejamentos.buscar(comando.fazenda.id, comando.ano);
    if (documento === undefined || documento.rascunho === null) {
      return falha({ codigo: 'sem_rascunho' });
    }
    const publicado = publicarRascunho(documento, {
      dia: paraDiaDaFazenda(dependencias.relogio.agora(), comando.fazenda.fuso),
      versoesUsadas: documento.rascunho.conteudo.planejamento.versoesUsadas,
      validar: (conteudo: ConteudoDoPlanejamentoForrageiro) =>
        validarRecomendacaoDoPlanejamentoForrageiro(conteudo.recomendacao),
    });
    if (publicado.ok) {
      await dependencias.planejamentos.guardar(comando.fazenda.id, comando.ano, publicado.valor);
    }
    return publicado;
  };
}
