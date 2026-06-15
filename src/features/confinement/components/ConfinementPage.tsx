import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { ConfinementDashboard } from './ConfinementDashboard';
import { ConfinementEntryForm } from './ConfinementEntryForm';
import { useConfinement } from '../hooks/useConfinement';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import type { Profile, ConfinementData } from '@/types';

interface ConfinementPageProps {
  profile: Profile | null;
}

export const ConfinementPage: React.FC<ConfinementPageProps> = ({ profile }) => {
  const [retiros, setRetiros] = useState<{ id: string; name: string }[]>([]);
  const [loadingRetiros, setLoadingRetiros] = useState(true);
  const [retiroId, setRetiroId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<ConfinementData | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const { actions } = useConfinement({ profile, retiroId });

  useEffect(() => {
    if (!profile?.farm_id) return;
    supabase
      .from('retiros')
      .select('id, name')
      .eq('farm_id', profile.farm_id)
      .order('name')
      .then(({ data }) => {
        setRetiros(data || []);
        setLoadingRetiros(false);
      });
  }, [profile?.farm_id]);

  const handleEdit = (entry: ConfinementData) => {
    setEditEntry(entry);
    setFormOpen(true);
  };

  const handleFormSubmit = async (data: Partial<ConfinementData>) => {
    try {
      await actions.submitEntry(data);
      toast.success('Registro salvo com sucesso!');
      setRefreshKey(k => k + 1);
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao salvar');
      throw err;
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-black uppercase tracking-wider text-foreground">Confinamento</h1>
          <p className="text-sm text-muted-foreground">GMD · GDC · Rendimento · Conversão · Lucratividade</p>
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

      <ConfinementDashboard
        key={refreshKey}
        profile={profile}
        retiros={retiros}
        retiroId={retiroId}
        onEdit={handleEdit}
      />

      <ConfinementEntryForm
        open={formOpen}
        onOpenChange={(open) => { setFormOpen(open); if (!open) setEditEntry(null); }}
        onSubmit={handleFormSubmit}
        retiros={retiros}
        initialData={editEntry}
      />
    </div>
  );
};
