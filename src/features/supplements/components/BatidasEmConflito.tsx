import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, RotateCcw, Trash2, Loader2, PackagePlus } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { batchSync, type BatidaEmConflito } from '../services/batchSync';

/** Rota da aba de insumos do Estoque, onde ficam "Entrada de estoque" e "Ajustar saldo". */
export const ROTA_ENTRADA_ESTOQUE = '/suplementos/estoque?aba=insumos';

interface BatidasEmConflitoProps {
  /**
   * Abre a ação de entrada de estoque. Na página de Estoque, troca para a aba
   * de insumos; sem a prop, navega para `ROTA_ENTRADA_ESTOQUE`.
   */
  onReporEstoque?: () => void;
}

/**
 * Batidas feitas offline que o servidor recusou (ex.: estoque insuficiente)
 * ou que não conseguiram ser enviadas. Ficam aqui até o usuário decidir:
 * tentar de novo (depois de lançar a entrada de estoque, por exemplo) ou descartar.
 *
 * Não renderiza nada se não houver conflitos.
 */
export const BatidasEmConflito: React.FC<BatidasEmConflitoProps> = ({ onReporEstoque }) => {
  const navigate = useNavigate();
  const [conflitos, setConflitos] = useState<BatidaEmConflito[]>([]);
  const [ocupadoId, setOcupadoId] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setConflitos(await batchSync.listarConflitos());
  }, []);

  useEffect(() => {
    void carregar();
    const recarregar = () => { void carregar(); };
    window.addEventListener('batch:conflict', recarregar);
    window.addEventListener('batch:sync-completed', recarregar);
    return () => {
      window.removeEventListener('batch:conflict', recarregar);
      window.removeEventListener('batch:sync-completed', recarregar);
    };
  }, [carregar]);

  if (conflitos.length === 0) return null;

  const reporEstoque = () => {
    if (onReporEstoque) onReporEstoque();
    else navigate(ROTA_ENTRADA_ESTOQUE);
  };

  const reenviar = async (c: BatidaEmConflito) => {
    setOcupadoId(c.id);
    try {
      const { synced } = await batchSync.reenviarConflito(c.id);
      if (synced > 0) toast.success('Batida registrada!');
      else toast.error('A batida ainda não pôde ser registrada. Veja o motivo.');
    } finally {
      setOcupadoId(null);
      await carregar();
    }
  };

  const descartar = async (c: BatidaEmConflito) => {
    if (!window.confirm(`Descartar a batida "${c.data.batch_name}"? Ela não será registrada e o estoque não muda.`)) return;
    setOcupadoId(c.id);
    try {
      await batchSync.descartarConflito(c.id);
      toast.success('Batida descartada.');
    } finally {
      setOcupadoId(null);
      await carregar();
    }
  };

  return (
    <Card className="border-destructive/40 rounded-none" role="region" aria-label="Batidas não registradas">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2 text-destructive">
          <AlertTriangle size={16} /> Batidas não registradas ({conflitos.length})
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Estas batidas foram feitas sem internet e o servidor não aceitou. O estoque não foi alterado.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {conflitos.map((c) => {
          const totalKg = c.data.ingredients.reduce((s, i) => s + i.quantity_used, 0);
          const ocupado = ocupadoId === c.id;
          return (
            <div key={c.id} className="flex flex-wrap items-start justify-between gap-3 border border-border p-3">
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-bold text-foreground">
                  {c.data.batch_name || 'Batida'} · {new Date(c.data.batch_date).toLocaleDateString('pt-BR')} · {totalKg.toLocaleString('pt-BR')} kg
                </p>
                <p className="text-sm text-destructive">{c.motivo}</p>
                {c.codigo === 'ESTOQUE_INSUFICIENTE' && (
                  <p className="text-sm text-muted-foreground">
                    Lance a entrada do insumo no estoque (admin ou controlador) e toque em "Tentar de novo".
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                {c.codigo === 'ESTOQUE_INSUFICIENTE' && (
                  <Button variant="outline" size="sm" className="rounded-none gap-1.5" disabled={ocupado} onClick={reporEstoque}>
                    <PackagePlus size={14} /> Entrada de estoque
                  </Button>
                )}
                <Button variant="outline" size="sm" className="rounded-none gap-1.5" disabled={ocupado} onClick={() => reenviar(c)}>
                  {ocupado ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />} Tentar de novo
                </Button>
                <Button variant="outline" size="sm" className="rounded-none gap-1.5 text-destructive hover:text-destructive" disabled={ocupado} onClick={() => descartar(c)}>
                  <Trash2 size={14} /> Descartar
                </Button>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};
