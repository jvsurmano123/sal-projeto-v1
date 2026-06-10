import React from 'react';
import { Wifi, CloudOff, RefreshCw, Database } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface CacheStatusProps {
  isOnline: boolean;
  isCacheData: boolean;
  cacheInfo: string | null;
  onForceSync: () => void;
}

export const CacheStatus: React.FC<CacheStatusProps> = ({
  isOnline,
  isCacheData,
  cacheInfo,
  onForceSync,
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
        {isOnline ? 'Online' : 'Offline Mode'}
      </Badge>

      {isCacheData && cacheInfo && (
        <div className="flex items-center gap-1 text-[0.6rem] font-bold text-muted-foreground">
          <Database size={10} />
          <span>{cacheInfo}</span>
        </div>
      )}

      {!isOnline && (
        <Button
          variant="outline"
          size="sm"
          onClick={onForceSync}
          className="h-6 gap-1 border-primary/40 bg-primary/10 px-2 text-[0.6rem] font-bold text-primary hover:bg-primary/20"
        >
          <RefreshCw size={10} />
          FORÇAR SYNC
        </Button>
      )}
    </div>
  );
};
