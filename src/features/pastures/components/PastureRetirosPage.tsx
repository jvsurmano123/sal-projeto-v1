import React, { useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Profile, Retiro } from '@/types';
import {
  Plus,
  MapPin,
  MapPinPlus,
  Pencil,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useOfflineData } from '@/hooks/useOfflineData';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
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
import { Skeleton } from '@/components/ui/skeleton';

interface Props {
  profile: Profile | null;
}

export const PastureRetirosPage: React.FC<Props> = ({ profile }) => {
  const [newRetiroName, setNewRetiroName] = useState('');
  const [editingRetiroId, setEditingRetiroId] = useState<string | null>(null);
  const [editingRetiroName, setEditingRetiroName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [retiroToDelete, setRetiroToDelete] = useState<string | null>(null);

  const contextKey =
    profile?.role === 'foreman'
      ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}`
      : profile?.role || 'guest';

  const {
    data: retiros,
    loading: retirosLoading,
    refresh: refreshRetiros,
  } = useOfflineData<Retiro>({
    key: `retiros_${profile?.farm_id}_${contextKey}`,
    tableName: 'retiros',
    filter: (q) => {
      let query = q.eq('farm_id', profile?.farm_id).order('name');
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

  const loading = retirosLoading || isSubmitting;

  const handleCreateRetiro = async () => {
    if (!newRetiroName || !profile?.farm_id) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('retiros')
        .insert([{ farm_id: profile?.farm_id, name: newRetiroName }])
        .select()
        .single();

      if (error) throw error;

      await refreshRetiros();
      setNewRetiroName('');
      toast.success('Retiro criado com sucesso');
    } catch (error) {
      console.error('Error creating retiro:', error);
      toast.error('Erro ao criar retiro');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateRetiro = async (id: string) => {
    if (!editingRetiroName) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('retiros')
        .update({ name: editingRetiroName })
        .eq('id', id);

      if (error) throw error;

      await refreshRetiros();
      setEditingRetiroId(null);
      toast.success('Retiro atualizado com sucesso');
    } catch (error) {
      console.error('Error updating retiro:', error);
      toast.error('Erro ao atualizar retiro');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRetiro = async (id: string) => {
    const { error } = await supabase.from('retiros').delete().eq('id', id);
    if (error) {
      toast.error(
        'Erro ao excluir (Pode haver pastos ligados): ' + error.message
      );
    } else {
      await refreshRetiros();
      toast.info('Retiro removido.');
    }
    setRetiroToDelete(null);
  };

  if (retirosLoading && !retiros.length) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-72" />
        <Skeleton className="h-64 w-full max-w-lg mx-auto" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Retiros operacionais
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Cadastre e gerencie os retiros da fazenda antes de vincular pastos
        </p>
      </div>

      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-[#c9e265]">
            Retiros Operacionais
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Formulário de criação */}
          <form
            className="flex gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              handleCreateRetiro();
            }}
          >
            <div className="relative flex-1">
              <MapPinPlus
                size={20}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                placeholder="Ex: Curral, Retiro Norte..."
                value={newRetiroName}
                onChange={(e) => setNewRetiroName(e.target.value)}
                className="pl-10"
                autoComplete="off"
              />
            </div>
            <Button
              type="submit"
              disabled={loading || !newRetiroName.trim()}
              className="gap-2"
            >
              <Plus size={20} />
              <span className="hidden sm:inline">Adicionar</span>
            </Button>
          </form>

          {/* Lista de retiros */}
          <div className="space-y-2.5 max-h-[min(480px,55vh)] overflow-y-auto">
            {retiros.map((r) => (
              <div
                key={r.id}
                className="flex justify-between items-center p-3 rounded-xl border bg-muted/30 min-h-[52px] transition-colors hover:bg-muted/50"
              >
                {editingRetiroId === r.id ? (
                  <div className="flex gap-2 w-full items-center">
                    <Input
                      value={editingRetiroName}
                      onChange={(e) => setEditingRetiroName(e.target.value)}
                      className="h-8 text-sm"
                      autoFocus
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-[#c9e265]"
                      onClick={() => handleUpdateRetiro(r.id)}
                    >
                      <Check size={16} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => setEditingRetiroId(null)}
                    >
                      <X size={16} />
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2.5 flex-1">
                      <MapPin size={16} className="text-[#c9e265]" />
                      <span className="font-semibold text-sm text-foreground">
                        {r.name}
                      </span>
                    </div>
                    <div className="flex gap-3">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => {
                          setEditingRetiroId(r.id);
                          setEditingRetiroName(r.name);
                        }}
                      >
                        <Pencil size={14} className="opacity-70" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive"
                        onClick={() => setRetiroToDelete(r.id)}
                      >
                        <Trash2 size={14} className="opacity-70" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* AlertDialog para exclusão de retiro */}
      <AlertDialog
        open={!!retiroToDelete}
        onOpenChange={() => setRetiroToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir retiro?</AlertDialogTitle>
            <AlertDialogDescription>
              Deseja realmente excluir este retiro? Se houver pastos nele, a
              operação pode falhar ou apagar em cascata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => retiroToDelete && handleDeleteRetiro(retiroToDelete)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PastureRetirosPage;
