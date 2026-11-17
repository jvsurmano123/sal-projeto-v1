import React, { useCallback, useEffect, useState } from 'react';
import type { SyncQueueItem } from '@/types';
import { SyncService } from '@/services/syncService';
import { WifiOff, Clock } from 'lucide-react';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { SYNC_EVENTS } from '@/lib/SyncEngine';
import FalhasSincronizacaoAviso from '../FalhasSincronizacaoAviso';

/** O SyncEngine conta as tentativas em `retryCount`; `tentativas` é o campo legado. */
function tentativasDe(item: SyncQueueItem): number {
  return (item as SyncQueueItem & { retryCount?: number }).retryCount ?? item.tentativas ?? 0;
}

interface PendingSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PendingSyncModal: React.FC<PendingSyncModalProps> = ({ isOpen, onClose }) => {
  const [pendingItems, setPendingItems] = useState<SyncQueueItem[]>([]);
  const { isOnline, forceSync } = useOfflineSync();

  const loadPendingItems = useCallback(async () => {
    const items = await SyncService.listarPendentes();
    setPendingItems(items);
  }, []);

  useEffect(() => {
    if (isOpen) {
      queueMicrotask(loadPendingItems);
    }
  }, [isOpen, loadPendingItems]);

  useEffect(() => {
    const handleSyncQueued = () => loadPendingItems();
    const handleSyncCompleted = () => loadPendingItems();
    // Eventos reais do SyncEngine (os antigos 'transfer-sync-*' não são mais disparados)
    window.addEventListener(SYNC_EVENTS.QUEUED, handleSyncQueued);
    window.addEventListener(SYNC_EVENTS.COMPLETED, handleSyncCompleted);
    return () => {
      window.removeEventListener(SYNC_EVENTS.QUEUED, handleSyncQueued);
      window.removeEventListener(SYNC_EVENTS.COMPLETED, handleSyncCompleted);
    };
  }, [loadPendingItems]);

  return (
    <Dialog open={isOpen} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-[480px] w-[90%] max-h-[80vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">
            Transferências Pendentes
          </DialogTitle>
        </DialogHeader>

        {!isOnline && (
          <div className="flex items-center gap-2 p-3 rounded-none bg-secondary mb-4 text-accent text-sm font-semibold">
            <WifiOff size={16} />
            Dispositivo offline
          </div>
        )}

        <FalhasSincronizacaoAviso />

        {pendingItems.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">
            Nenhuma transferência pendente de sincronização.
          </p>
        ) : (
          <>
            <div className="flex flex-col gap-3">
              {pendingItems.map((item) => (
                <Card key={item.id} className="p-3 px-4 border-border bg-secondary">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-semibold text-foreground">
                      {item.payload.usuario_nome || 'Transferência'}
                    </span>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock size={12} />
                      {tentativasDe(item)} tentativa{tentativasDe(item) !== 1 ? 's' : ''}
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {item.payload.quantidade_total} animais —{' '}
                    <Badge variant="secondary" className="text-[0.65rem]">
                      {item.payload.tipo === 'total' ? 'Total' : 'Parcial'}
                    </Badge>
                  </div>
                  {item.syncError && (
                    <div className="text-[11px] text-destructive mt-1">
                      Último erro: {item.syncError}
                    </div>
                  )}
                  {item.proximo_retry_em && (
                    <div className="text-[11px] text-accent mt-1">
                      Próxima tentativa: {new Date(item.proximo_retry_em).toLocaleString('pt-BR')}
                    </div>
                  )}
                </Card>
              ))}
            </div>

            <Button
              className="w-full mt-4 py-3.5 rounded-lg bg-signal text-primary-foreground font-bold text-sm min-h-[56px] hover:bg-signal/90"
              onClick={forceSync}
            >
              Sincronizar Agora
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PendingSyncModal;
