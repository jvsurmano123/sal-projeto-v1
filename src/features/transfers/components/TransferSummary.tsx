import React from 'react';
import type { TransferenciaDestino } from '@/types';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { ArrowRight, Wifi, WifiOff } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface TransferSummaryProps {
  origemNome: string;
  tipo: 'total' | 'parcial';
  quantidadeTotal: number;
  destinos: TransferenciaDestino[];
  quantidadeDisponivel?: number;
  retiroDestinoNome?: string;
}

const TransferSummary: React.FC<TransferSummaryProps> = ({
  origemNome,
  tipo,
  quantidadeTotal,
  destinos,
  quantidadeDisponivel,
  retiroDestinoNome,
}) => {
  const { isOnline } = useOfflineSync();

  return (
    <Card className="p-4 border-border bg-card">
      {/* Header with online/offline status */}
      <div className="flex justify-between items-center mb-4">
        <h4 className="text-[17px] font-bold text-foreground m-0">Resumo</h4>
        <div
          className={`flex items-center gap-1 text-xs font-semibold ${
            isOnline ? 'text-success' : 'text-destructive'
          }`}
        >
          {isOnline ? <Wifi size={14} /> : <WifiOff size={14} />}
          {isOnline ? 'Online' : 'Offline'}
        </div>
      </div>

      {/* Route */}
      <div className="flex items-center gap-2 py-3 px-4 bg-secondary rounded-xl mb-3">
        <span className="font-bold text-foreground text-sm">{origemNome}</span>
        <ArrowRight size={22} className="text-[#c9e265] flex-shrink-0" />
        <span className="font-bold text-foreground text-sm truncate">
          {retiroDestinoNome || destinos.map((d) => d.pasture_destino_nome).join(', ')}
        </span>
      </div>

      {/* Type badge + quantity */}
      <div className="flex justify-between items-center pt-3.5 border-t-2 border-border mt-3.5">
        <Badge
          variant={tipo === 'total' ? 'default' : 'secondary'}
          className={`text-sm font-semibold ${
            tipo === 'total'
              ? 'bg-success/10 text-success'
              : 'bg-warning/10 text-warning'
          }`}
        >
          {retiroDestinoNome
            ? 'Aguardando Aprovação'
            : tipo === 'total'
            ? 'Lote inteiro'
            : 'Quantidade'}
        </Badge>
        <span className="text-2xl font-black text-[#c9e265]">{quantidadeTotal}</span>
      </div>

      {/* Remaining for parcial */}
      {tipo === 'parcial' && quantidadeDisponivel != null && (
        <div className="mt-3 p-2.5 px-3.5 rounded-lg bg-secondary border border-border flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Fica no pasto:</span>
          <span className="text-xl font-bold text-success">
            {quantidadeDisponivel - quantidadeTotal}
          </span>
        </div>
      )}

      {/* Distribution for multiple destinations */}
      {destinos.length > 1 && (
        <div className="mt-3.5 pt-3.5 border-t border-border">
          <span className="text-[13px] font-semibold text-muted-foreground uppercase tracking-wider">
            Distribuição:
          </span>
          {destinos.map((d) => (
            <div
              key={d.pasture_destino_id}
              className="flex justify-between mt-2 py-1.5"
            >
              <span className="text-[15px] text-foreground">{d.pasture_destino_nome}</span>
              <span className="text-base font-bold text-foreground">{d.quantidade}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};

export default TransferSummary;
