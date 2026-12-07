import {
  lerLotacao,
  lerPlanejamentoForrageiro,
  type ConteudoDaLotacao,
  type ConteudoDoPlanejamentoForrageiro,
  type DependenciasDaLotacao,
  type FazendaDaLotacao,
} from '@central/aplicacao';
import type { EntradaDaLotacao, EntradaDoPlanejamentoForrageiro } from '@central/contratos';
import { RecalculoRecusado } from './errosDaGravacao.ts';

export function recalcularLotacao(calculo: DependenciasDaLotacao) {
  return async (fazenda: FazendaDaLotacao, entrada: EntradaDaLotacao): Promise<ConteudoDaLotacao> => {
    const lotacao = await lerLotacao(calculo, { fazenda, epoca: entrada.epoca });
    if (!lotacao.ok) throw new RecalculoRecusado(lotacao.erro);
    return { lotacao: lotacao.valor, recomendacao: entrada.recomendacao };
  };
}

export function recalcularPlanejamento(calculo: DependenciasDaLotacao) {
  return async (
    fazenda: FazendaDaLotacao,
    ano: number,
    entrada: EntradaDoPlanejamentoForrageiro,
  ): Promise<ConteudoDoPlanejamentoForrageiro> => {
    const planejamento = await lerPlanejamentoForrageiro(calculo, {
      fazenda,
      ano,
      premissasInformadas: entrada.premissas,
    });
    if (!planejamento.ok) throw new RecalculoRecusado(planejamento.erro);
    return { planejamento: planejamento.valor, recomendacao: entrada.recomendacao };
  };
}
