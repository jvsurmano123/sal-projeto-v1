import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SYNC_EVENTS } from '@/lib/SyncEngine';
import {
  transferSync,
  TRANSFER_FALHA_EVENT,
  type FalhaSincronizacaoTransferencia,
} from '@/services/TransferSync';

/**
 * Lista as transferências feitas offline que o servidor recusou (ex.: quantidade insuficiente).
 * Elas saem da fila sem ser aplicadas; aqui o usuário vê o motivo e dispensa o aviso.
 */
const FalhasSincronizacaoAviso: React.FC = () => {
  const [falhas, setFalhas] = useState<FalhaSincronizacaoTransferencia[]>([]);

  const carregar = useCallback(async () => {
    setFalhas(await transferSync.listarFalhas());
  }, []);

  useEffect(() => {
    queueMicrotask(carregar);
    const handler = () => {
      carregar();
    };
    window.addEventListener(TRANSFER_FALHA_EVENT, handler);
    window.addEventListener(SYNC_EVENTS.FAILURES_CHANGED, handler);
    return () => {
      window.removeEventListener(TRANSFER_FALHA_EVENT, handler);
      window.removeEventListener(SYNC_EVENTS.FAILURES_CHANGED, handler);
    };
  }, [carregar]);

  const dispensar = async (id: string) => {
    await transferSync.dispensarFalha(id);
    await carregar();
  };

  if (falhas.length === 0) return null;

  return (
    <div
      role="alert"
      className="mb-6 p-4 border border-destructive border-l-4 border-l-destructive bg-destructive/5 rounded-none"
    >
      <div className="flex items-center gap-2 mb-3">
        <AlertTriangle size={18} className="text-destructive shrink-0" aria-hidden="true" />
        <strong className="text-sm font-bold text-destructive">
          {falhas.length === 1
            ? '1 transferência feita offline não foi aplicada'
            : `${falhas.length} transferências feitas offline não foram aplicadas`}
        </strong>
      </div>
      <ul className="flex flex-col gap-2 m-0 p-0 list-none">
        {falhas.map((f) => (
          <li
            key={f.id}
            className="flex items-start justify-between gap-3 p-3 bg-card border border-border rounded-none"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground m-0">
                {f.quantidade_total} {f.quantidade_total === 1 ? 'animal' : 'animais'}
                {f.pasture_origem_nome ? ` de ${f.pasture_origem_nome}` : ''}
                {f.lote_origem_nome ? ` (lote ${f.lote_origem_nome})` : ''}
                {f.destinos_nomes ? ` para ${f.destinos_nomes}` : ''}
              </p>
              <p className="text-xs text-muted-foreground m-0 mt-1">
                Feita em {new Date(f.criada_em).toLocaleString('pt-BR')}. Os animais não foram
                movidos.
              </p>
              <p className="text-xs text-destructive font-semibold m-0 mt-1">{f.message}</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
              onClick={() => dispensar(f.id)}
              aria-label="Dispensar aviso"
              title="Dispensar aviso"
            >
              <X size={16} />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default FalhasSincronizacaoAviso;
