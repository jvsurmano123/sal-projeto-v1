import {
  autorizar,
  versaoVigente,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import {
  lerPlanejamentoForrageiro,
  type DependenciasDoCalculoDoPlanejamento,
  type ErroDaConsultaDoPlanejamentoForrageiro,
  type PedidoDePlanejamentoForrageiro,
} from '../lerPlanejamentoForrageiro.ts';
import type { PlanejamentoForrageiroConsultado } from '../planejamentoForrageiroConsultado.ts';
import type { RepositorioDePlanejamentosForrageiros } from '../portas.ts';

export type ComandoDeConsultarPlanejamentoForrageiro = PedidoDePlanejamentoForrageiro & {
  readonly usuario: UsuarioParaAutorizar;
};

export type ErroDeConsultarPlanejamentoForrageiro = RecusaNaFazenda | ErroDaConsultaDoPlanejamentoForrageiro;

export type DependenciasDoPlanejamentoForrageiro = DependenciasDoCalculoDoPlanejamento & {
  readonly planejamentos: RepositorioDePlanejamentosForrageiros;
};

export function criarConsultarPlanejamentoForrageiro(dependencias: DependenciasDoPlanejamentoForrageiro) {
  return async function consultarPlanejamentoForrageiro(
    comando: ComandoDeConsultarPlanejamentoForrageiro,
  ): Promise<Resultado<PlanejamentoForrageiroConsultado, ErroDeConsultarPlanejamentoForrageiro>> {
    const autorizacao = autorizar(comando.usuario, { tipo: 'editar_planejamento_forrageiro' }, comando.fazenda);
    if (!autorizacao.ok) {
      return autorizacao;
    }
    const documento = await dependencias.planejamentos.buscar(comando.fazenda.id, comando.ano);
    const ultimo = documento === undefined ? undefined : (documento.rascunho ?? versaoVigente(documento));
    return lerPlanejamentoForrageiro(dependencias, {
      fazenda: comando.fazenda,
      ano: comando.ano,
      premissasInformadas: ultimo?.conteudo.planejamento.premissas ?? [],
    });
  };
}
