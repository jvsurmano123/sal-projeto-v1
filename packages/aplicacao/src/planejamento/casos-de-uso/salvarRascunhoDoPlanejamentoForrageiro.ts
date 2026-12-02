import {
  autorizar,
  criarDocumentoVersionado,
  editarRascunho,
  sucesso,
  type DocumentoVersionado,
  type PremissaDoLote,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import {
  lerPlanejamentoForrageiro,
  type ErroDaConsultaDoPlanejamentoForrageiro,
  type PedidoDePlanejamentoForrageiro,
} from '../lerPlanejamentoForrageiro.ts';
import type { ConteudoDoPlanejamentoForrageiro } from '../planejamentoForrageiroConsultado.ts';
import type { DependenciasDoPlanejamentoForrageiro } from './consultarPlanejamentoForrageiro.ts';

export type ComandoDeSalvarRascunhoDoPlanejamentoForrageiro = PedidoDePlanejamentoForrageiro & {
  readonly usuario: UsuarioParaAutorizar;
  readonly premissas: ReadonlyArray<PremissaDoLote>;
  readonly recomendacao: string;
};

export type ErroDeSalvarRascunhoDoPlanejamentoForrageiro = RecusaNaFazenda | ErroDaConsultaDoPlanejamentoForrageiro;

export function criarSalvarRascunhoDoPlanejamentoForrageiro(dependencias: DependenciasDoPlanejamentoForrageiro) {
  return async function salvarRascunhoDoPlanejamentoForrageiro(
    comando: ComandoDeSalvarRascunhoDoPlanejamentoForrageiro,
  ): Promise<
    Resultado<DocumentoVersionado<ConteudoDoPlanejamentoForrageiro>, ErroDeSalvarRascunhoDoPlanejamentoForrageiro>
  > {
    const autorizacao = autorizar(comando.usuario, { tipo: 'editar_planejamento_forrageiro' }, comando.fazenda);
    if (!autorizacao.ok) {
      return autorizacao;
    }
    const planejamento = await lerPlanejamentoForrageiro(dependencias, {
      fazenda: comando.fazenda,
      ano: comando.ano,
      premissasInformadas: comando.premissas,
    });
    if (!planejamento.ok) {
      return planejamento;
    }
    const conteudo = { planejamento: planejamento.valor, recomendacao: comando.recomendacao };
    const existente = await dependencias.planejamentos.buscar(comando.fazenda.id, comando.ano);
    const documento =
      existente === undefined ? criarDocumentoVersionado(conteudo) : editarRascunho(existente, conteudo);
    await dependencias.planejamentos.guardar(comando.fazenda.id, comando.ano, documento);
    return sucesso(documento);
  };
}
