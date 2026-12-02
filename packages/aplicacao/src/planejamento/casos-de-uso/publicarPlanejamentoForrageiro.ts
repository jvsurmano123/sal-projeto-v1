import {
  autorizar,
  editarRascunho,
  falha,
  paraDiaDaFazenda,
  publicarRascunho,
  sucesso,
  validarRecomendacaoDoPlanejamentoForrageiro,
  type DocumentoVersionado,
  type ErroDaRecomendacaoDoPlanejamentoForrageiro,
  type ErroDePublicacao,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import {
  lerPlanejamentoForrageiro,
  type DependenciasDoCalculoDoPlanejamento,
  type ErroDaConsultaDoPlanejamentoForrageiro,
  type PedidoDePlanejamentoForrageiro,
} from '../lerPlanejamentoForrageiro.ts';
import type { ConteudoDoPlanejamentoForrageiro } from '../planejamentoForrageiroConsultado.ts';
import type { RepositorioDePlanejamentosForrageiros } from '../portas.ts';

export type ComandoDePublicarPlanejamentoForrageiro = PedidoDePlanejamentoForrageiro & {
  readonly usuario: UsuarioParaAutorizar;
};

export type ErroDePublicarPlanejamentoForrageiro =
  | RecusaNaFazenda
  | ErroDaConsultaDoPlanejamentoForrageiro
  | ErroDePublicacao<ErroDaRecomendacaoDoPlanejamentoForrageiro>;

export type DependenciasDePublicarPlanejamentoForrageiro = DependenciasDoCalculoDoPlanejamento & {
  readonly planejamentos: RepositorioDePlanejamentosForrageiros;
  readonly relogio: Relogio;
};

async function recalcularRascunho(
  dependencias: DependenciasDoCalculoDoPlanejamento,
  comando: ComandoDePublicarPlanejamentoForrageiro,
  { planejamento: doRascunho, recomendacao }: ConteudoDoPlanejamentoForrageiro,
): Promise<Resultado<ConteudoDoPlanejamentoForrageiro, ErroDaConsultaDoPlanejamentoForrageiro>> {
  const planejamento = await lerPlanejamentoForrageiro(dependencias, {
    fazenda: comando.fazenda,
    ano: comando.ano,
    premissasInformadas: doRascunho.premissas,
  });
  return planejamento.ok ? sucesso({ planejamento: planejamento.valor, recomendacao }) : planejamento;
}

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
    const recalculado = await recalcularRascunho(dependencias, comando, documento.rascunho.conteudo);
    if (!recalculado.ok) {
      return recalculado;
    }
    const publicado = publicarRascunho(editarRascunho(documento, recalculado.valor), {
      dia: paraDiaDaFazenda(dependencias.relogio.agora(), comando.fazenda.fuso),
      versoesUsadas: recalculado.valor.planejamento.versoesUsadas,
      validar: (conteudo: ConteudoDoPlanejamentoForrageiro) =>
        validarRecomendacaoDoPlanejamentoForrageiro(conteudo.recomendacao),
    });
    if (publicado.ok) {
      await dependencias.planejamentos.guardar(comando.fazenda.id, comando.ano, publicado.valor);
    }
    return publicado;
  };
}
