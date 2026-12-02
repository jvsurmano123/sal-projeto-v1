import type { ComandoDeAjustarParametrosDoPasto, ComandoDeRegistrarVedacao } from '@central/aplicacao';
import { useMemo } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';

export type PedidoDeAjuste = Omit<ComandoDeAjustarParametrosDoPasto, 'usuario' | 'fazendaId' | 'pastoId'>;

export type PedidoDeVedacao = Omit<ComandoDeRegistrarVedacao, 'usuario' | 'fazendaId' | 'pastoId'>;

type ContextoDoPasto = Pick<ComandoDeAjustarParametrosDoPasto, 'usuario' | 'fazendaId' | 'pastoId'>;

export function useAjusteDoPasto({ usuario, fazendaId, pastoId }: ContextoDoPasto) {
  const casos = useCasosDeUso();
  return useMemo(() => {
    const contexto = { usuario, fazendaId, pastoId };
    return {
      conferir: (pedido: PedidoDeAjuste) => casos.conferirAjusteDoPasto({ ...contexto, ...pedido }),
      salvar: (pedido: PedidoDeAjuste) => casos.ajustarParametrosDoPasto({ ...contexto, ...pedido }),
      vedar: (pedido: PedidoDeVedacao) => casos.registrarVedacao({ ...contexto, ...pedido }),
    };
  }, [casos, usuario, fazendaId, pastoId]);
}

export type AcoesDoAjuste = ReturnType<typeof useAjusteDoPasto>;
