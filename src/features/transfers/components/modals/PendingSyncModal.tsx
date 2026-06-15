import React, { useEffect, useState } from 'react';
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

interface PendingSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PendingSyncModal: React.FC<PendingSyncModalProps> = ({ isOpen, onClose }) => {
  const [pendingItems, setPendingItems] = useState<SyncQueueItem[]>([]);
  const { isOnline, forceSync } = useOfflineSync();

  useEffect(() => {
    if (isOpen) {
      loadPendingItems();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleSyncQueued = () => loadPendingItems();
    const handleSyncCompleted = () => loadPendingItems();
    window.addEventListener('transfer-sync-queued', handleSyncQueued);
    window.addEventListener('transfer-sync-completed', handleSyncCompleted);
    return () => {
      window.removeEventListener('transfer-sync-queued', handleSyncQueued);
      window.removeEventListener('transfer-sync-completed', handleSyncCompleted);
    };
  }, []);

  const loadPendingItems = async () => {
    const items = await SyncService.listarPendentes();
    setPendingItems(items);
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-[480px] w-[90%] max-h-[80vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">
            Transferências Pendentes
          </DialogTitle>
        </DialogHeader>

        {!isOnline && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-secondary mb-4 text-warning text-sm font-semibold">
            <WifiOff size={16} />
            Dispositivo offline
          </div>
        )}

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
                      {item.tentativas} tentativa{item.tentativas !== 1 ? 's' : ''}
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {item.payload.quantidade_total} animais —{' '}
                    <Badge variant="secondary" className="text-[0.65rem]">
                      {item.payload.tipo === 'total' ? 'Total' : 'Parcial'}
                    </Badge>
                  </div>
                  {item.proximo_retry_em && (
                    <div className="text-[11px] text-warning mt-1">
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
