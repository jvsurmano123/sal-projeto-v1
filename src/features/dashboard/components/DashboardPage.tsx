import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Settings, Activity, Map as MapIcon, Skull } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { TransferService } from '@/services/transferService';
import { toast } from 'sonner';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import type { Profile, Breed } from '@/types';

import { useDashboard } from '../hooks/useDashboard';
import { DashboardSkeleton } from './DashboardSkeleton';
import { StatCards } from './StatCards';
import { FarmOnboarding } from './FarmOnboarding';
import { ConsumptionChart } from './ConsumptionChart';
import { HeadcountChart } from './HeadcountChart';
import { PlanVsActualChart } from './PlanVsActualChart';
import { useDistributionCharts } from '../hooks/useDistributionCharts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CowIcon } from '@/components/icons/CowIcon';
import { BirthFormModal } from '@/features/herd/components/BirthFormModal';
import { DeathFormModal } from '@/features/mortality/components/DeathFormModal';
import { useBirths } from '@/features/herd/hooks/useBirths';
import { useMortality } from '@/features/mortality/hooks/useMortality';

// Lazy import do TransferApprovals para code-splitting
const TransferApprovals = React.lazy(
  () => import('@/features/transfers/components/TransferApprovals'),
);

interface DashboardPageProps {
  profile: Profile | null;
}

/**
 * DashboardPage — Página principal do Dashboard.
 *
 * Integra: useDashboard hook, StatCards, QuickActions, OperationalInsights,
 * FarmOnboarding, DeliveryReportModal, TransferApprovals, Pull-to-refresh.
 *
 * Loading state: DashboardSkeleton (shadcn).
 * Farm onboarding: FarmOnboarding quando profile.farm_id é null.
 */
export const DashboardPage: React.FC<DashboardPageProps> = ({ profile }) => {
  const [newFarmName, setNewFarmName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const { state, actions, computed } = useDashboard(profile);
  const charts = useDistributionCharts(profile);

  const { loading: birthsLoading, registerBirth } = useBirths(profile);
  const { isSubmitting: isDeathSubmitting, registerDeath } = useMortality({ profile });

  const [isBirthModalOpen, setIsBirthModalOpen] = useState(false);
  const [isDeathModalOpen, setIsDeathModalOpen] = useState(false);
  const [breeds, setBreeds] = useState<Breed[]>([]);

  useEffect(() => {
    const loadBreeds = async () => {
      if (!profile?.farm_id) return;
      const { data } = await supabase
        .from('breeds')
        .select('*')
        .eq('farm_id', profile.farm_id)
        .order('name');
      if (data) setBreeds(data as Breed[]);
    };
    loadBreeds();
  }, [profile?.farm_id]);

  // ─── Realtime: inscrições de aprovações pendentes (foreman) ─────────────
  useEffect(() => {
    const fetchCount = async () => {
      if (profile?.id && profile.role === 'foreman') {
        await TransferService.contarAprovacoesPendentes(
          profile.id,
          profile.retiro_ids,
        );
      }
    };
    fetchCount();

    let subscription: any;
    if (profile?.id && profile.role === 'foreman') {
      subscription = TransferService.subscribeApprovals(
        profile.id,
        profile.retiro_ids,
        () => {
          fetchCount();
          window.dispatchEvent(new CustomEvent('update-approvals-count'));
        },
      );
    }

    const handleUpdate = () => fetchCount();
    window.addEventListener('update-approvals-count', handleUpdate);

    return () => {
      window.removeEventListener('update-approvals-count', handleUpdate);
      if (subscription) subscription.unsubscribe();
    };
  }, [profile?.id, profile?.role, profile?.retiro_ids?.join(',')]);

  // ─── Pull-to-refresh ────────────────────────────────────────────────────
  const pulling = usePullToRefresh(async () => {
    await Promise.all([actions.refreshLots(), actions.refreshFarm()]);
  });

  // ─── Farm onboarding ────────────────────────────────────────────────────
  const handleCreateFarm = async () => {
    if (!profile?.id || !newFarmName.trim()) return;
    setIsSubmitting(true);
    try {
      const { data: newFarm, error: farmError } = await supabase
        .from('farms')
        .insert([{ name: newFarmName.trim(), owner_id: profile.id }])
        .select()
        .single();

      if (farmError) throw farmError;

      const { error: profileError } = await supabase
        .from('profiles')
        .update({ farm_id: newFarm.id, role: 'admin' })
        .eq('id', profile.id);

      if (profileError) throw profileError;

      toast.success('Fazenda criada com sucesso!');
      window.location.reload();
    } catch (err) {
      console.error(err);
      toast.error('Erro ao criar fazenda');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Auto-link se convite pendente ──────────────────────────────────────
  useEffect(() => {
    const autoLinkIfInvited = async () => {
      const storedInvite = localStorage.getItem('pending_invite');
      if (profile && !profile.farm_id && storedInvite) {
        setIsSubmitting(true);
        console.log('Detectado convite pendente. Tentando vínculo automático...');

        try {
          const { error } = await supabase
            .from('profiles')
            .update({ farm_id: storedInvite, role: 'cowboy' })
            .eq('id', profile.id);

          if (!error) {
            localStorage.removeItem('pending_invite');
            window.location.reload();
          }
        } catch (err) {
          console.error('Falha no auto-vínculo:', err);
        } finally {
          setIsSubmitting(false);
        }
      }
    };

    autoLinkIfInvited();
  }, [profile]);

  // ─── Loading state ──────────────────────────────────────────────────────
  if (state.loading) {
    return <DashboardSkeleton />;
  }

  // ─── Farm onboarding (farm_id null) ─────────────────────────────────────
  if (!profile?.farm_id) {
    return (
      <FarmOnboarding
        newFarmName={newFarmName}
        setNewFarmName={setNewFarmName}
        onSubmit={handleCreateFarm}
        isSubmitting={isSubmitting}
      />
    );
  }

  // ─── Render principal ───────────────────────────────────────────────────
  return (
    <div className="space-y-6 reveal">
      {/* Pull-to-refresh indicator */}
      {pulling && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
          <Activity className="animate-spin" size={20} />
          <span>Sincronizando...</span>
        </div>
      )}

      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Badge
            variant="outline"
            className="bg-signal/10 text-signal gap-1.5 mb-3 border-signal/20"
          >
            <span className="w-2 h-2 rounded-none bg-signal animate-pulse" />
            OPERAÇÃO ATIVA
          </Badge>
          <h1 className="text-2xl font-bold text-foreground truncate max-w-full">{state.farm?.name}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Ecossistema digital de inteligência pecuária e gestão de alta precisão.
          </p>
        </div>
        <div className="flex gap-2 items-center flex-wrap">
          <Button variant="outline" onClick={() => navigate('/pastagens-analytics')} className="min-h-11 gap-2 shrink-0">
            <MapIcon size={18} /> Analytics Pastagens
          </Button>
          <Button variant="outline" onClick={() => setIsBirthModalOpen(true)} className="min-h-11 gap-2 shrink-0">
            <CowIcon size={18} /> Nascimentos
          </Button>
          <Button variant="outline" onClick={() => setIsDeathModalOpen(true)} className="min-h-11 gap-2 shrink-0">
            <Skull size={18} /> Mortes
          </Button>
          <Button variant="outline" onClick={() => navigate('/configuracoes')} className="min-h-11 gap-2 shrink-0">
            <Settings size={18} /> Configurações
          </Button>
        </div>
      </header>

      {/* TransferApprovals (foreman only) */}
      {profile?.role === 'foreman' && (
        <React.Suspense fallback={<Skeleton className="h-36 w-full rounded-none" />}>
          <div className="mb-6">
            <TransferApprovals profile={profile} />
          </div>
        </React.Suspense>
      )}

      {/* StatCards */}
      <StatCards
        totalAnimals={computed.totalAnimals}
        totalWeeklyKg={computed.totalWeeklyKg}
        totalBags={computed.totalBags}
        totalTrips={computed.totalTrips}
        bagWeightKg={state.farm?.bag_weight_kg || 30}
      />

      {/* Charts: Recharts */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ConsumptionChart data={charts.consumption} loading={charts.loading} />
          <HeadcountChart data={charts.headcount} loading={charts.loading} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <PlanVsActualChart data={charts.planVsActual} loading={charts.loading} />
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                Distribuição por Retiro (Kg)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {charts.loading ? (
                <Skeleton className="h-[260px] w-full" />
              ) : (
                <div className="space-y-3">
                  {charts.retiroDistribution.slice(0, 7).map((item) => {
                    const max = charts.retiroDistribution[0]?.kg || 1;
                    const pct = Math.round((item.kg / max) * 100);
                    return (
                      <div key={item.nome} className="space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-foreground font-medium truncate max-w-[60%]">
                            {item.nome}
                          </span>
                          <span className="text-sm text-muted-foreground font-bold">
                            {item.kg.toLocaleString()} kg
                          </span>
                        </div>
                        <div className="h-2 bg-muted overflow-hidden">
                          <div
                            className="h-full transition-all duration-500"
                            style={{ width: `${pct}%`, backgroundColor: item.fill }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {charts.retiroDistribution.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      Sem dados de distribuição no período.
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Birth Form Modal */}
      <BirthFormModal
        isOpen={isBirthModalOpen}
        onClose={() => setIsBirthModalOpen(false)}
        onSubmit={registerBirth}
        pastures={state.pastures?.map((p: any) => ({ id: p.id, name: p.name })) || []}
        breeds={breeds}
        isSubmitting={birthsLoading}
      />

      {/* Death Form Modal */}
      <DeathFormModal
        isOpen={isDeathModalOpen}
        onClose={() => setIsDeathModalOpen(false)}
        lots={state.enrichedLots}
        onRegister={registerDeath}
        isSubmitting={isDeathSubmitting}
      />
    </div>
  );
};
