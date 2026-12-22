import { prazoDoRelatorio, sucesso, type RelatorioAEntregar } from '@central/dominio';
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useLeitura } from '../../comum';

export function usePrazoDaVisita(visitaId: string): RelatorioAEntregar | null {
  const { gestao } = useCasosDeUso();
  const { situacao } = useLeitura(
    useCallback(() => gestao.lerVisitasSemRelatorio?.() ?? Promise.resolve(sucesso([])), [gestao]),
  );
  const visita =
    situacao.tipo === 'pronta' ? situacao.valor.find((pendente) => pendente.visitaId === visitaId) : undefined;
  return visita === undefined ? null : prazoDoRelatorio(visita, gestao.hoje());
}
