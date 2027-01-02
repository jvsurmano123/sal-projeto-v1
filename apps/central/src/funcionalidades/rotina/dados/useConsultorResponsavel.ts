import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useLeitura } from '../../comum';

export function useConsultorResponsavel(fazendaId: string): string | null {
  const { gestao } = useCasosDeUso();
  const { situacao } = useLeitura(useCallback(() => gestao.lerNomes(fazendaId), [gestao, fazendaId]));
  if (situacao.tipo !== 'pronta') return null;
  return situacao.valor.find(({ papel }) => papel === 'consultor_responsavel')?.nome ?? null;
}
