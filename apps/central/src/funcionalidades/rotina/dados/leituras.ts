import { sucesso } from '@central/dominio';
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { diasDaSemanaDe, useLeitura } from '../../comum';

export function useAcoes(fazendaId: string | null) {
  const { gestao } = useCasosDeUso();
  return useLeitura(useCallback(() => gestao.lerAcoes({ fazendaId }), [gestao, fazendaId]));
}

export function useAlertas() {
  const { gestao } = useCasosDeUso();
  return useLeitura(gestao.lerAlertas);
}

export function useVisitas(inicio: string, fim: string) {
  const { gestao } = useCasosDeUso();
  return useLeitura(useCallback(() => gestao.lerVisitas({ inicio, fim }), [gestao, inicio, fim]));
}

export function useVisita(id: string) {
  const { gestao } = useCasosDeUso();
  return useLeitura(useCallback(() => gestao.lerVisita(id), [gestao, id]));
}

export function useMeuDia(hoje: string) {
  const { gestao } = useCasosDeUso();
  return useLeitura(
    useCallback(async () => {
      const semana = diasDaSemanaDe(hoje);
      const [visitas, alertas, acoes] = await Promise.all([
        gestao.lerVisitas({ inicio: semana[0] ?? hoje, fim: semana[6] ?? hoje }),
        gestao.lerAlertas(),
        gestao.lerAcoes({ fazendaId: null }),
      ]);
      if (!visitas.ok) return visitas;
      if (!alertas.ok) return alertas;
      if (!acoes.ok) return acoes;
      return sucesso({ visitas: visitas.valor, alertas: alertas.valor, acoes: acoes.valor });
    }, [gestao, hoje]),
  );
}
