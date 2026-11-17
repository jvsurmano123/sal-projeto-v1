import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { SYNC_EVENTS } from '@/lib/SyncEngine';
import type { FalhaDeSync, SyncEngineItem } from '@/lib/SyncEngine';
import { FILAS_DE_SYNC } from '../lib/filasDeSync';
import type { FilaDeSync } from '../lib/filasDeSync';

interface FalhaListada {
  fila: FilaDeSync;
  falha: FalhaDeSync<SyncEngineItem>;
}

interface FalhasDeEnvioProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nome legível do lote (para abastecimentos). */
  descreverLote?: (lotId: string) => string | undefined;
}

function formatarData(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Lista simples dos registros que o servidor recusou, com tentar de novo / descartar. */
export const FalhasDeEnvio: React.FC<FalhasDeEnvioProps> = ({ open, onOpenChange, descreverLote }) => {
  const [falhas, setFalhas] = useState<FalhaListada[]>([]);
  const [confirmandoDescarte, setConfirmandoDescarte] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const listas = await Promise.all(
      FILAS_DE_SYNC.map(async (fila) =>
        (await fila.engine.getFailedItems()).map((falha) => ({ fila, falha })),
      ),
    );
    setFalhas(
      listas.flat().sort((a, b) => b.falha.falhouEm.localeCompare(a.falha.falhouEm)),
    );
  }, []);

  useEffect(() => {
    if (!open) return;
    carregar();
    const aoMudar = () => carregar();
    window.addEventListener(SYNC_EVENTS.FAILURES_CHANGED, aoMudar);
    return () => window.removeEventListener(SYNC_EVENTS.FAILURES_CHANGED, aoMudar);
  }, [open, carregar]);

  const chave = (f: FalhaListada) => `${f.fila.id}:${f.falha.item.id}`;

  const tentarDeNovo = async (f: FalhaListada) => {
    setOcupado(chave(f));
    try {
      if (!navigator.onLine) {
        toast.info('Sem internet. O registro voltou para a fila e será enviado quando houver sinal.');
      }
      const resultado = await f.fila.engine.retryFailedItem(f.falha.item.id);
      if (resultado && resultado.synced > 0) {
        toast.success('Registro enviado.');
      }
    } catch (err) {
      console.error('[Campo] Erro ao reenviar falha:', err);
      toast.error('Não foi possível reenviar agora.');
    } finally {
      setOcupado(null);
      carregar();
    }
  };

  const descartar = async (f: FalhaListada) => {
    if (confirmandoDescarte !== chave(f)) {
      setConfirmandoDescarte(chave(f));
      return;
    }
    setConfirmandoDescarte(null);
    await f.fila.engine.discardFailedItem(f.falha.item.id);
    toast.info('Registro descartado.');
    carregar();
  };

  const descrever = (f: FalhaListada): string => {
    const item = f.falha.item as SyncEngineItem & { lot_id?: string; amount_delivered_kg?: number };
    const partes: string[] = [f.fila.rotulo];
    if (item.lot_id) partes.push(descreverLote?.(item.lot_id) ?? 'Lote');
    if (typeof item.amount_delivered_kg === 'number') {
      partes.push(`${item.amount_delivered_kg.toLocaleString('pt-BR')} kg`);
    }
    return partes.join(' • ');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-destructive/40 bg-card">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-black uppercase">
            <AlertTriangle size={18} className="text-destructive" />
            Falhas no envio
          </DialogTitle>
          <DialogDescription className="text-sm font-semibold text-muted-foreground">
            O servidor recusou estes registros. Eles continuam guardados no aparelho até você
            tentar de novo ou descartar.
          </DialogDescription>
        </DialogHeader>

        {falhas.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma falha pendente.</p>
        ) : (
          <ul className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
            {falhas.map((f) => (
              <li key={chave(f)} className="flex flex-col gap-2 border border-border bg-secondary p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-extrabold">{descrever(f)}</p>
                  <span className="shrink-0 text-[0.65rem] font-bold text-muted-foreground">
                    {formatarData(f.falha.item.createdAt)}
                  </span>
                </div>
                <p className="text-xs font-semibold text-destructive">{f.falha.motivo}</p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={ocupado === chave(f)}
                    onClick={() => tentarDeNovo(f)}
                    className="min-h-11 flex-1 gap-1 font-bold"
                  >
                    <RotateCcw size={14} />
                    Tentar de novo
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={ocupado === chave(f)}
                    onClick={() => descartar(f)}
                    className="min-h-11 flex-1 gap-1 border-destructive/40 font-bold text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 size={14} />
                    {confirmandoDescarte === chave(f) ? 'Confirmar descarte' : 'Descartar'}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
};
