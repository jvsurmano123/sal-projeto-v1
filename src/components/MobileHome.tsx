import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import {
  LayoutDashboard, Map as MapIcon, Tractor, Archive,
  ArrowRightLeft, ShieldCheck, Package, CircleUser, Settings,
  Warehouse, RefreshCw, History, Skull,
} from 'lucide-react';
import type { Profile, Breed, Lot } from '@/types';
import { CowIcon } from '@/components/icons/CowIcon';
import { supabase } from '@/lib/supabase';
import { BirthFormModal } from '@/features/herd/components/BirthFormModal';
import { DeathFormModal } from '@/features/mortality/components/DeathFormModal';
import { useBirths } from '@/features/herd/hooks/useBirths';
import { useMortality } from '@/features/mortality/hooks/useMortality';
import { lotesAtivos } from '@/entities/lots/arquivamento';
import { useOfflineData } from '@/hooks/useOfflineData';

interface MobileHomeProps {
  profile: Profile | null;
}

interface MenuItem {
  to?: string;
  icon: React.ElementType;
  label: string;
  desc: string;
  roles: string[];
  action?: () => void;
}

export const MobileHome: React.FC<MobileHomeProps> = ({ profile }) => {
  const navigate = useNavigate();
  const firstName = profile?.full_name?.split(' ')[0] || 'Usuário';

  const [isBirthModalOpen, setIsBirthModalOpen] = useState(false);
  const [isDeathModalOpen, setIsDeathModalOpen] = useState(false);
  const [breeds, setBreeds] = useState<Breed[]>([]);

  const { loading: birthsLoading, registerBirth } = useBirths(profile);
  const { isSubmitting: isDeathSubmitting, registerDeath } = useMortality({ profile });

  const { data: lots } = useOfflineData<Lot>({
    key: `lots_${profile?.farm_id}`,
    tableName: 'lots',
    select: '*, pastures(name, retiro_id), supplements(name, consumption_g_day)',
    filter: (q: any) => q.eq('farm_id', profile?.farm_id).order('name'),
    dependencies: [profile?.farm_id],
    enabled: !!profile?.farm_id,
  });

  const { data: pastures } = useOfflineData<{ id: string; name: string }>({
    key: `pastures_${profile?.farm_id}`,
    tableName: 'pastures',
    select: '*, retiros!inner(*)',
    filter: (q: any) => q.eq('retiros.farm_id', profile?.farm_id).order('name'),
    dependencies: [profile?.farm_id],
    enabled: !!profile?.farm_id,
  });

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

  const ITEMS: MenuItem[] = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', desc: 'Indicadores e gráficos', roles: ['admin','controller','foreman'] },
    { to: '/pastos', icon: MapIcon, label: 'Pastos', desc: 'Mapa e gestão', roles: ['admin','controller','foreman','cowboy'] },
    { to: '/rebanho', icon: CowIcon, label: 'Rebanho', desc: 'Lotes e nascimentos', roles: ['admin','controller','foreman','cowboy'] },
    { to: '/transferencia', icon: ArrowRightLeft, label: 'Transferir', desc: 'Movimentação', roles: ['admin','controller','foreman','cowboy'] },
    { to: '/campo', icon: Tractor, label: 'Modo Campo', desc: 'Suplementação', roles: ['admin','controller','foreman','cowboy','supplementer'] },
    { to: '/confinamento', icon: Warehouse, label: 'Confinamento', desc: 'Desempenho e custos', roles: ['admin'] },
    { to: '/reposicao', icon: RefreshCw, label: 'Reposição', desc: 'Compra de animais', roles: ['admin'] },
    { to: '/historico', icon: Archive, label: 'Histórico', desc: 'Relatórios', roles: ['admin','controller','foreman'] },
    { to: '/transferencias', icon: History, label: 'Transferências', desc: 'Histórico', roles: ['admin','controller','foreman'] },
    { to: '/suplementos', icon: Package, label: 'Suplementos', desc: 'Fábrica e estoque', roles: ['admin','controller'] },
    { to: '/aprovacoes', icon: ShieldCheck, label: 'Aprovações', desc: 'Transferências pendentes', roles: ['admin','controller','foreman'] },
    { to: '/usuarios', icon: CircleUser, label: 'Equipe', desc: 'Usuários', roles: ['admin'] },
    { to: '/configuracoes', icon: Settings, label: 'Config.', desc: 'Ajustes do sistema', roles: ['admin','controller','foreman','cowboy','supplementer','viewer'] },
    { icon: CowIcon, label: 'Nascimento', desc: 'Registrar bezerro', roles: ['admin','controller','foreman','cowboy'], action: () => setIsBirthModalOpen(true) },
    { icon: Skull, label: 'Morte', desc: 'Registrar baixa', roles: ['admin','controller','foreman','cowboy'], action: () => setIsDeathModalOpen(true) },
  ];

  const visibleItems = ITEMS.filter(
    (item) => item.roles.some((r) => profile?.role === r)
  );

  return (
    <div className="min-h-screen bg-background pb-2">
      {/* Header */}
      <div className="px-4 pt-6 pb-5 border-b border-border mb-5">
        <h1 className="text-2xl font-black uppercase tracking-widest text-foreground">
          MÁXIMA
        </h1>
        <p className="text-xs font-semibold text-muted-foreground mt-1">
          Olá, {firstName}
        </p>
      </div>

      {/* Module Grid */}
      <div className="px-4">
        <div className="grid grid-cols-2 gap-3">
          {visibleItems.map((item) => (
            <button
              key={item.label}
              onClick={() => item.action ? item.action() : navigate(item.to!)}
              className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
            >
              <Card className="border-border bg-card hover:border-signal/50 hover:shadow-sm transition-all duration-200 active:scale-[0.97] cursor-pointer rounded-none">
                <CardContent className="flex flex-col items-center justify-center gap-3 p-5 min-h-[130px]">
                  <div className="flex items-center justify-center w-14 h-14 bg-secondary border border-border rounded-none">
                    <item.icon size={28} className="text-foreground" strokeWidth={1.5} />
                  </div>
                  <div className="text-center">
                    <span className="block text-sm font-bold text-foreground leading-tight">
                      {item.label}
                    </span>
                    <span className="block text-[0.55rem] font-semibold text-muted-foreground mt-0.5 uppercase tracking-wider">
                      {item.desc}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      </div>

      {/* Birth Form Modal */}
      <BirthFormModal
        isOpen={isBirthModalOpen}
        onClose={() => setIsBirthModalOpen(false)}
        onSubmit={registerBirth}
        pastures={pastures.map((p: any) => ({ id: p.id, name: p.name }))}
        breeds={breeds}
        isSubmitting={birthsLoading}
      />

      {/* Death Form Modal */}
      <DeathFormModal
        isOpen={isDeathModalOpen}
        onClose={() => setIsDeathModalOpen(false)}
        lots={lotesAtivos(lots)}
        onRegister={registerDeath}
        isSubmitting={isDeathSubmitting}
      />
    </div>
  );
};

export default MobileHome;
