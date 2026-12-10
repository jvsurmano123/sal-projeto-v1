import {
  criarRecalcularDerivados,
  type DependenciasDoMotorDeDerivados,
  type ErroDoRecalculo,
  type ResumoDoRecalculo,
} from '@central/aplicacao';
import type { Resultado } from '@central/dominio';

export type ServidorDoMotorDeDerivados = {
  readonly chaveDeServico: string;
  readonly recalcularDerivados: ReturnType<typeof criarRecalcularDerivados>;
};

export type RecalculoDoSobDemanda = (fazendaId: string) => Promise<Resultado<ResumoDoRecalculo, ErroDoRecalculo>>;

export function ligarMotorDeDerivados(
  chaveDeServico: string,
  dependencias: DependenciasDoMotorDeDerivados,
): ServidorDoMotorDeDerivados {
  return { chaveDeServico, recalcularDerivados: criarRecalcularDerivados(dependencias) };
}
