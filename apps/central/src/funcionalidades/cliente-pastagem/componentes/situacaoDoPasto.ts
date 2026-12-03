import type { PastoDaTelaDePastagem } from '@central/aplicacao';
import type { EstadoDoSelo } from '@central/ui';
import { Lock, type LucideIcon } from 'lucide-react';

export type SituacaoDoPasto = 'vedado' | 'estimado' | 'sem-lote' | 'sobrando' | 'na-meta' | 'lotado';

export function formatarUaHa(valor: number) {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

export function percentualDoSuporte(pasto: PastoDaTelaDePastagem) {
  if (pasto.lotacaoUaHa === null) return null;
  return Math.round((pasto.lotacaoUaHa / pasto.suporteUaHa) * 100);
}

export function situacaoDoPasto(pasto: PastoDaTelaDePastagem): SituacaoDoPasto {
  const percentual = percentualDoSuporte(pasto);
  if (pasto.vedadoHaDias !== null) return 'vedado';
  if (pasto.semPesagem === 'sim') return 'estimado';
  if (percentual === null) return 'sem-lote';
  if (percentual > 100) return 'lotado';
  if (percentual < 70) return 'sobrando';
  return 'na-meta';
}

type Selo = { readonly estado: EstadoDoSelo; readonly palavra: string; readonly icone?: LucideIcon };

export function seloDaSituacao(pasto: PastoDaTelaDePastagem): Selo {
  const percentual = percentualDoSuporte(pasto);
  switch (situacaoDoPasto(pasto)) {
    case 'vedado':
      return { estado: 'offline', palavra: `Vedado · ${String(pasto.vedadoHaDias)} dias`, icone: Lock };
    case 'estimado':
      return { estado: 'estimated', palavra: `≈ ${String(percentual)}% · sem pesagem` };
    case 'sem-lote':
      return { estado: 'offline', palavra: 'Sem lote' };
    case 'sobrando':
      return { estado: 'info', palavra: `Sobrando pasto · ${String(percentual)}%` };
    case 'lotado':
      return { estado: 'danger', palavra: `Lotado · ${String(percentual)}%` };
    case 'na-meta':
      return { estado: 'ok', palavra: `Na meta · ${String(percentual)}%` };
  }
}
