import React from 'react';
import { Wifi, CloudOff, RefreshCw, Database, Clock, AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface CacheStatusProps {
  isOnline: boolean;
  isCacheData: boolean;
  cacheInfo: string | null;
  onForceSync: () => void;
  /** Registros guardados no aparelho aguardando envio. */
  pendentes?: number;
  /** Registros que o servidor recusou (lista de falhas). */
  falhas?: number;
  onAbrirFalhas?: () => void;
}

export const CacheStatus: React.FC<CacheStatusProps> = ({
  isOnline,
  isCacheData,
  cacheInfo,
  onForceSync,
  pendentes = 0,
  falhas = 0,
  onAbrirFalhas,
}) => {
  return (
    <div className="flex flex-col items-end gap-1.5">
      <Badge
        variant={isOnline ? 'default' : 'secondary'}
        className={`flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wider ${
          isOnline
            ? 'bg-success/10 text-success border-success/40'
            : 'bg-destructive/10 text-destructive border-destructive/40'
        }`}
      >
        {isOnline ? <Wifi size={12} /> : <CloudOff size={12} />}
        {isOnline ? 'Online' : 'Offline'}
      </Badge>

      {isCacheData && cacheInfo && (
        <div className="flex items-center gap-1 text-[0.6rem] font-bold text-muted-foreground">
          <Database size={10} />
          <span>{cacheInfo}</span>
        </div>
      )}

      {pendentes > 0 && (
        <div className="flex items-center gap-1 text-[0.6rem] font-bold uppercase text-accent">
          <Clock size={10} />
          <span>
            {pendentes} aguardando envio
          </span>
        </div>
      )}

      {falhas > 0 && (
        <Button
          variant="outline"
          size="sm"
          onClick={onAbrirFalhas}
          className="h-6 gap-1 border-destructive/40 bg-destructive/10 px-2 text-[0.6rem] font-bold text-destructive hover:bg-destructive/20"
        >
          <AlertTriangle size={10} />
          {falhas} {falhas === 1 ? 'FALHA NO ENVIO' : 'FALHAS NO ENVIO'}
        </Button>
      )}

      {/* Sempre que houver algo na fila, online ou offline */}
      {pendentes > 0 && (
        <Button
          variant="outline"
          size="sm"
          onClick={onForceSync}
          className="h-6 gap-1 border-primary/40 bg-primary/10 px-2 text-[0.6rem] font-bold text-signal hover:bg-primary/20"
        >
          <RefreshCw size={10} />
          FORÇAR SYNC
        </Button>
      )}
    </div>
  );
};
