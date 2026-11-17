import React, { useEffect, useState } from 'react';
import type { TransferenciaDestino } from '@/types';
import { checkConnectivity, onConnectivityChanged } from '@/utils/offline';
import { ArrowRight, Wifi, WifiOff } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface TransferSummaryProps {
  origemNome: string;
  /** Nome do lote que está sendo transferido. */
  loteOrigemNome?: string;
  tipo: 'total' | 'parcial';
  quantidadeTotal: number;
  destinos: TransferenciaDestino[];
  quantidadeDisponivel?: number;
  retiroDestinoNome?: string;
}

/** Texto do que acontece com o lote em cada destino. */
function descreverDestino(
  d: TransferenciaDestino,
  tipo: 'total' | 'parcial',
  totalDestinos: number,
  loteOrigemNome?: string
): string | null {
  if (d.pasto_vazio) {
    const nome = d.nome_lote?.trim() || loteOrigemNome || '';
    if (tipo === 'total' && totalDestinos === 1) {
      if (!nome || nome === loteOrigemNome) {
        return 'O lote será movido com o mesmo nome.';
      }
      return `O lote será movido e passará a se chamar "${nome}".`;
    }
    return nome ? `Novo lote: "${nome}".` : 'Será criado um lote novo.';
  }
  if (d.lote_atual_nome) {
    return `Somados ao lote "${d.lote_atual_nome}".`;
  }
  return null;
}

const TransferSummary: React.FC<TransferSummaryProps> = ({
  origemNome,
  loteOrigemNome,
  tipo,
  quantidadeTotal,
  destinos,
  quantidadeDisponivel,
  retiroDestinoNome,
}) => {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    let ativo = true;
    void (async () => {
      const online = await checkConnectivity();
      if (ativo && typeof online === 'boolean') setIsOnline(online);
    })();
    const parar = onConnectivityChanged(setIsOnline);
    return () => { ativo = false; parar(); };
  }, []);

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

      {/* Lote de origem */}
      {loteOrigemNome && (
        <div className="mb-3">
          <span className="block text-[0.65rem] font-extrabold tracking-widest text-muted-foreground uppercase">
            Lote transferido
          </span>
          <span className="block text-base font-bold text-foreground">{loteOrigemNome}</span>
        </div>
      )}

      {/* Route */}
      <div className="flex items-center gap-2 py-3 px-4 bg-secondary rounded-none mb-3">
        <span className="font-bold text-foreground text-sm">{origemNome}</span>
        <ArrowRight size={22} className="text-signal flex-shrink-0" />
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
              : 'bg-accent/10 text-accent'
          }`}
        >
          {retiroDestinoNome
            ? 'Aguardando Aprovação'
            : tipo === 'total'
            ? 'Lote inteiro'
            : 'Quantidade'}
        </Badge>
        <span className="text-2xl font-black text-signal">{quantidadeTotal}</span>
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

      {/* Destinos: quantidade e o que acontece com o lote em cada um */}
      {!retiroDestinoNome && destinos.length > 0 && (
        <div className="mt-3.5 pt-3.5 border-t border-border">
          <span className="text-[13px] font-semibold text-muted-foreground uppercase tracking-wider">
            {destinos.length > 1 ? 'Distribuição:' : 'Destino:'}
          </span>
          {destinos.map((d) => {
            const descricao = descreverDestino(d, tipo, destinos.length, loteOrigemNome);
            return (
              <div key={d.pasture_destino_id} className="mt-2 py-1.5">
                <div className="flex justify-between">
                  <span className="text-[15px] text-foreground">{d.pasture_destino_nome}</span>
                  <span className="text-base font-bold text-foreground">{d.quantidade}</span>
                </div>
                {descricao && (
                  <p className="text-xs text-muted-foreground m-0 mt-0.5">{descricao}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {retiroDestinoNome && (
        <p className="mt-3 text-xs text-muted-foreground m-0">
          Os capatazes do retiro {retiroDestinoNome} vão aprovar e escolher os pastos. Os animais
          só saem da origem depois da aprovação.
        </p>
      )}
    </Card>
  );
};

export default TransferSummary;
