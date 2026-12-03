import { autorizar, sucesso, type RecusaNaFazenda, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import type { DocumentoComRevisao } from '../../documento-versionado/portas.ts';
import type { PedidoDePlanejamentoForrageiro } from '../lerPlanejamentoForrageiro.ts';
import type { ConteudoDoPlanejamentoForrageiro } from '../planejamentoForrageiroConsultado.ts';
import type { RepositorioDePlanejamentosForrageiros } from '../portas.ts';

export type ComandoDeAbrirDocumentoDoPlanejamentoForrageiro = PedidoDePlanejamentoForrageiro & {
  readonly usuario: UsuarioParaAutorizar;
};

export type DocumentoDoPlanejamentoForrageiro = DocumentoComRevisao<ConteudoDoPlanejamentoForrageiro> | undefined;

export type DependenciasDeAbrirDocumentoDoPlanejamentoForrageiro = {
  readonly planejamentos: RepositorioDePlanejamentosForrageiros;
};

export function criarAbrirDocumentoDoPlanejamentoForrageiro(
  dependencias: DependenciasDeAbrirDocumentoDoPlanejamentoForrageiro,
) {
  return async function abrirDocumentoDoPlanejamentoForrageiro(
    comando: ComandoDeAbrirDocumentoDoPlanejamentoForrageiro,
  ): Promise<Resultado<DocumentoDoPlanejamentoForrageiro, RecusaNaFazenda>> {
    const autorizacao = autorizar(comando.usuario, { tipo: 'ver_a_fazenda' }, comando.fazenda);
    if (!autorizacao.ok) {
      return autorizacao;
    }
    return sucesso(await dependencias.planejamentos.buscar(comando.fazenda.id, comando.ano));
  };
}
