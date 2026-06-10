import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import type { Pasture, Profile, Retiro } from '@/types';
import { Plus, MapPin, LandPlot, Gauge } from 'lucide-react';
import { toast } from 'sonner';
import { useOfflineData } from '@/hooks/useOfflineData';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

interface Props {
  profile: Profile | null;
}

export const PastureCadastroPage: React.FC<Props> = ({ profile }) => {
  const [newPastureName, setNewPastureName] = useState('');
  const [newPastureRetiroId, setNewPastureRetiroId] = useState('');
  const [newPastureCapacity, setNewPastureCapacity] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const contextKey =
    profile?.role === 'foreman'
      ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}`
      : profile?.role || 'guest';

  const { refresh: refreshPastures } = useOfflineData<Pasture>({
    key: `pastures_${profile?.farm_id}_${contextKey}`,
    tableName: 'pastures',
    select: '*, retiros!inner(*)',
    filter: (q) => {
      let query = q
        .select('*, retiros!inner(*)')
        .eq('retiros.farm_id', profile?.farm_id)
        .order('name');
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('retiro_id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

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

  const handleCreateManualPasture = async () => {
    if (!newPastureName || !newPastureRetiroId || !profile?.farm_id) return;
    setIsSubmitting(true);

    const { error } = await supabase.from('pastures').insert({
      name: newPastureName,
      retiro_id: newPastureRetiroId,
      capacity: Number(newPastureCapacity) || 0,
      geometry: null,
    });

    if (error) {
      toast.error('Erro ao criar pasto: ' + error.message);
    } else {
      setNewPastureName('');
      setNewPastureRetiroId('');
      setNewPastureCapacity('');
      toast.success('Pasto cadastrado manualmente.');
      await Promise.all([refreshPastures(), refreshRetiros()]);
    }
    setIsSubmitting(false);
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
          Cadastro manual de pastos
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Crie pastos sem geometria (sem polígono no mapa) vinculados a um retiro
        </p>
      </div>

      {retiros.length === 0 ? (
        <Card className="max-w-lg mx-auto p-6 text-center">
          <p className="text-muted-foreground mb-4">
            Não há retiros cadastrados. Cadastre ao menos um retiro antes de
            criar pastos.
          </p>
          <Button asChild>
            <Link to="/pastos/retiros">Ir para cadastro de retiros</Link>
          </Button>
        </Card>
      ) : (
        <Card className="max-w-lg mx-auto">
          <CardHeader>
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-[#c9e265]">
              Cadastro Manual
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Nome do pasto */}
            <div className="space-y-2">
              <Label className="sr-only">Nome do pasto</Label>
              <div className="relative">
                <LandPlot
                  size={20}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  placeholder="Nome do pasto"
                  value={newPastureName}
                  onChange={(e) => setNewPastureName(e.target.value)}
                  className="pl-10"
                  autoComplete="off"
                />
              </div>
            </div>

            {/* Retiro */}
            <div className="space-y-2">
              <Label className="sr-only">Retiro</Label>
              <div className="relative">
                <MapPin
                  size={20}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground z-10"
                  aria-hidden
                />
                <Select
                  value={newPastureRetiroId}
                  onValueChange={setNewPastureRetiroId}
                >
                  <SelectTrigger className="pl-10">
                    <SelectValue placeholder="Selecionar retiro..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Selecionar retiro...</SelectItem>
                    {retiros.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Capacidade */}
            <div className="space-y-2">
              <Label className="sr-only">Capacidade em UA (opcional)</Label>
              <div className="relative">
                <Gauge
                  size={20}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  type="number"
                  placeholder="Cap. (UA) — opcional"
                  min={0}
                  step={1}
                  value={newPastureCapacity}
                  onChange={(e) => setNewPastureCapacity(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {/* Submit */}
            <Button
              className="w-full gap-2"
              onClick={handleCreateManualPasture}
              disabled={loading || !newPastureName || !newPastureRetiroId}
            >
              <Plus size={18} /> Cadastrar pasto
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default PastureCadastroPage;
