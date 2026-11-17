import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useReplacement } from '../hooks/useReplacement';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ReplacementDashboard } from './ReplacementDashboard';
import { ReplacementEntryForm } from './ReplacementEntryForm';
import { replacementSync } from '../services/replacementSync';
import { Loader2, Plus, CloudOff, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type { Profile, ReplacementData } from '@/types';

interface ReplacementPageProps {
  profile: Profile | null;
}

export const ReplacementPage: React.FC<ReplacementPageProps> = ({ profile }) => {
  const [retiros, setRetiros] = useState<{ id: string; name: string }[]>([]);
  const [loadingRetiros, setLoadingRetiros] = useState(true);
  const [erroRetiros, setErroRetiros] = useState<string | null>(null);
  const [tentativaRetiros, setTentativaRetiros] = useState(0);
  const [retiroId, setRetiroId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<ReplacementData | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const { actions, computed } = useReplacement({ profile, retiroId });
  const { isOnline, pendingCount } = computed;

  useEffect(() => {
    if (!profile?.farm_id) return;
    let ativo = true;
    supabase
      .from('retiros')
      .select('id, name')
      .eq('farm_id', profile.farm_id)
      .order('name')
      .then(({ data, error }) => {
        if (!ativo) return;
        // Erro não pode virar "lista vazia" silenciosa: o usuário precisa saber
        if (error) setErroRetiros(navigator.onLine
          ? 'Não foi possível carregar os retiros.'
          : 'Sem conexão: não foi possível carregar os retiros.');
        else setRetiros(data || []);
        setLoadingRetiros(false);
      }, () => {
        if (!ativo) return;
        setErroRetiros('Não foi possível carregar os retiros.');
        setLoadingRetiros(false);
      });
    return () => { ativo = false; };
  }, [profile?.farm_id, tentativaRetiros]);

  const handleEdit = (entry: ReplacementData) => {
    setEditEntry(entry);
    setFormOpen(true);
  };

  // Erros (ex.: período já ocupado) são mostrados pelo formulário, que fica
  // aberto; aqui só o sucesso — sem toast duplicado.
  const handleFormSubmit = async (data: Partial<ReplacementData>) => {
    // Edição é sempre pelo id do lançamento aberto (o id não muda mais)
    const result = (await actions.submitEntry({ ...data, id: editEntry?.id })) as { offline?: boolean } | null;
    toast.success(result?.offline ? 'Salvo no aparelho (sem internet).' : 'Registro salvo com sucesso!');
    setRefreshKey(k => k + 1);
    return result;
  };

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      const { synced, failed } = await replacementSync.processQueue();
      if (synced > 0 && failed === 0) {
        toast.success(`${synced} registro(s) sincronizado(s)!`);
        setRefreshKey(k => k + 1);
      } else if (failed > 0) {
        toast.warning(`${synced} sincronizado(s), ${failed} falha(s)`);
      } else {
        toast.info('Nada para sincronizar');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao sincronizar');
    } finally {
      setSyncing(false);
    }
  };

  if (loadingRetiros) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 size={32} className="animate-spin text-signal" />
      </div>
    );
  }

  return (
    <div className="reveal space-y-6 pb-8">
      {/** Indicador de status offline / fila pendente */}
      <div className="flex items-center gap-2 flex-wrap">
        {!isOnline && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-destructive/10 text-destructive border border-destructive/30 text-[10px] font-bold uppercase tracking-wider">
            <CloudOff size={12} />
            Offline
          </div>
        )}
        {pendingCount > 0 && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-accent/10 text-accent border border-accent/30 text-[10px] font-bold uppercase tracking-wider">
            <RefreshCw size={12} />
            {pendingCount} pendente{pendingCount !== 1 ? 's' : ''}
            <button
              onClick={handleManualSync}
              disabled={syncing || !isOnline}
              className="ml-1 px-1.5 py-0.5 bg-accent text-accent-foreground hover:bg-accent/80 transition-colors text-[9px] font-bold uppercase disabled:opacity-50 cursor-pointer"
            >
              {syncing ? '...' : 'Sinc'}
            </button>
          </div>
        )}
      </div>

      {erroRetiros && retiros.length === 0 && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive rounded-none">
          <span>{erroRetiros} Sem eles não dá para lançar reposição.</span>
          <Button variant="outline" size="sm" className="rounded-none" onClick={() => { setErroRetiros(null); setLoadingRetiros(true); setTentativaRetiros(t => t + 1); }}>
            Tentar de novo
          </Button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-black uppercase tracking-wider text-foreground">Reposição</h1>
          <p className="text-sm text-muted-foreground">Volume · Preço · Peso · Frete · Comissão</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={retiroId || 'all'} onValueChange={(v) => setRetiroId(v === 'all' ? null : v)}>
            <SelectTrigger className="w-[180px] h-10 rounded-none text-sm">
              <SelectValue placeholder="Todos os retiros" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os retiros</SelectItem>
              {retiros.map((r) => (
                <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => { setEditEntry(null); setFormOpen(true); }} className="rounded-none h-10 bg-signal text-signal-foreground hover:bg-signal/90 gap-1.5" size="sm">
            <Plus size={16} /> Novo Registro
          </Button>
        </div>
      </div>

      <ReplacementDashboard
        key={refreshKey}
        profile={profile}
        retiros={retiros}
        retiroId={retiroId}
        onEdit={handleEdit}
      />

      <ReplacementEntryForm
        open={formOpen}
        onOpenChange={(open) => { setFormOpen(open); if (!open) setEditEntry(null); }}
        onSubmit={handleFormSubmit}
        retiros={retiros}
        initialData={editEntry}
      />
    </div>
  );
};
