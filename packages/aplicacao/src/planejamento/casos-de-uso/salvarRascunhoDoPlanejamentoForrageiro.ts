import {
  autorizar,
  criarDocumentoVersionado,
  editarRascunho,
  type PremissaDoLote,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { DocumentoComRevisao, RascunhoDesatualizado, RevisaoLida } from '../../documento-versionado/portas.ts';
import {
  lerPlanejamentoForrageiro,
  type ErroDaConsultaDoPlanejamentoForrageiro,
  type PedidoDePlanejamentoForrageiro,
} from '../lerPlanejamentoForrageiro.ts';
import type { ConteudoDoPlanejamentoForrageiro } from '../planejamentoForrageiroConsultado.ts';
import type { DependenciasDoPlanejamentoForrageiro } from './consultarPlanejamentoForrageiro.ts';

export type ComandoDeSalvarRascunhoDoPlanejamentoForrageiro = PedidoDePlanejamentoForrageiro &
  RevisaoLida & {
    readonly usuario: UsuarioParaAutorizar;
    readonly premissas: ReadonlyArray<PremissaDoLote>;
    readonly recomendacao: string;
  };

export type ErroDeSalvarRascunhoDoPlanejamentoForrageiro =
  RecusaNaFazenda | ErroDaConsultaDoPlanejamentoForrageiro | RascunhoDesatualizado;

export function criarSalvarRascunhoDoPlanejamentoForrageiro(dependencias: DependenciasDoPlanejamentoForrageiro) {
  return async function salvarRascunhoDoPlanejamentoForrageiro(
    comando: ComandoDeSalvarRascunhoDoPlanejamentoForrageiro,
  ): Promise<
    Resultado<DocumentoComRevisao<ConteudoDoPlanejamentoForrageiro>, ErroDeSalvarRascunhoDoPlanejamentoForrageiro>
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
    return dependencias.planejamentos.guardar(comando.fazenda.id, comando.ano, {
      documento,
      revisaoEsperada: comando.revisao,
    });
  };
}
