import React, { useState } from 'react';
import type { Profile } from '@/types';
import { useTransferHistory } from '../hooks/useTransferHistory';
import { TransferCard } from './TransferCard';
import { TransferService } from '@/services/transferService';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { MoveRight, XCircle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface TransferHistoryPageProps {
  profile: Profile | null;
}

export const TransferHistoryPage: React.FC<TransferHistoryPageProps> = ({
  profile,
}) => {
  const { transferencias, loading, error, refresh, temMais, carregandoMais, carregarMais, aviso } =
    useTransferHistory(profile?.farm_id, profile?.id);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [undoingId, setUndoingId] = useState<string | null>(null);
  // Id aguardando confirmação no diálogo (separado do id em andamento: cancelar o diálogo
  // não pode deixar o botão do card travado como "em andamento").
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmUndoId, setConfirmUndoId] = useState<string | null>(null);

  const formatarData = (dataISO: string) => {
    const data = new Date(dataISO);
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(data);
  };

  const handleExcluirTransferencia = async (id: string) => {
    if (profile?.role !== 'admin') return;
    try {
      setDeletingId(id);
      await TransferService.excluirTransferencia(id);
      toast.success('Transferência excluída.');
      await refresh();
      if (expandedId === id) setExpandedId(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error && err.message ? err.message : 'Erro ao apagar transferência');
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  const handleDesfazerTransferencia = async (id: string) => {
    if (profile?.role !== 'admin') return;
    try {
      setUndoingId(id);
      const res = await TransferService.desfazerTransferencia(id);
      if (!res.success) {
        toast.error(res.message || 'Não foi possível desfazer a transferência');
        return;
      }
      toast.success('Transferência desfeita.');
      await refresh();
      if (expandedId === id) setExpandedId(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error && err.message ? err.message : 'Erro ao desfazer transferência');
    } finally {
      setUndoingId(null);
      setConfirmUndoId(null);
    }
  };

  // Loading skeleton
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <Card className="max-w-lg mx-auto p-8 text-center border-destructive/30">
          <XCircle size={32} className="mx-auto mb-3 text-destructive" />
          <p className="text-sm font-semibold text-destructive mb-4">{error}</p>
          <Button onClick={refresh}>Tentar novamente</Button>
        </Card>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            Histórico de Transferências
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {temMais ? 'Últimas ' : ''}
            {transferencias.length}{' '}
            {transferencias.length === 1
              ? 'transferência registrada'
              : 'transferências registradas'}
          </p>
        </div>
        <Button variant="outline" onClick={refresh} className="gap-2">
          <RefreshCw size={16} /> Atualizar
        </Button>
      </div>

      {aviso && (
        <p
          role="status"
          className="rounded-none border border-border bg-secondary px-4 py-3 font-body text-sm text-muted-foreground"
        >
          {aviso}
        </p>
      )}

      {/* Lista */}
      {transferencias.length === 0 ? (
        <Card className="p-8 text-center">
          <MoveRight
            size={48}
            className="mx-auto mb-4 opacity-30 text-muted-foreground"
          />
          <p className="text-base font-semibold text-foreground">
            Nenhuma transferência registrada
          </p>
          <p className="text-sm text-muted-foreground mt-2">
            As transferências realizadas aparecerão aqui
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {transferencias.map((t) => (
            <TransferCard
              key={t.id}
              transferencia={t}
              isExpanded={expandedId === t.id}
              onExpand={() =>
                setExpandedId(expandedId === t.id ? null : t.id)
              }
              onDelete={() => setConfirmDeleteId(t.id)}
              onUndo={() => setConfirmUndoId(t.id)}
              isDeleting={deletingId === t.id}
              isUndoing={undoingId === t.id}
              profileRole={profile?.role}
              formatarData={formatarData}
            />
          ))}
          {temMais && (
            <Button
              variant="outline"
              onClick={carregarMais}
              disabled={carregandoMais}
              className="w-full min-h-11"
            >
              {carregandoMais ? 'Carregando…' : 'Carregar mais antigas'}
            </Button>
          )}
        </div>
      )}

      {/* AlertDialog para exclusão */}
      <AlertDialog
        open={confirmDeleteId !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteId(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir transferência?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja apagar esta transferência? Esta ação não
              pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                confirmDeleteId && handleExcluirTransferencia(confirmDeleteId)
              }
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AlertDialog para reversão */}
      <AlertDialog
        open={confirmUndoId !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmUndoId(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desfazer transferência?</AlertDialogTitle>
            <AlertDialogDescription>
              Os animais voltarão ao pasto de origem e serão retirados dos
              pastos de destino. Um lote que foi movido volta para o pasto de
              origem. Esta ação só pode ser feita uma vez.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirmUndoId && handleDesfazerTransferencia(confirmUndoId)}
            >
              Desfazer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
