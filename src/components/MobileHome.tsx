import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import {
  LayoutDashboard, Map as MapIcon, Tractor, Archive,
  ArrowRightLeft, ShieldCheck, Package, CircleUser, Settings,
  Warehouse, RefreshCw, History,
} from 'lucide-react';
import type { Profile } from '@/types';
import { CowIcon } from '@/components/icons/CowIcon';

interface MobileHomeProps {
  profile: Profile | null;
}

interface MenuItem {
  to: string;
  icon: React.ElementType;
  label: string;
  desc: string;
  roles: string[];
}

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
  { to: '/aprovacoes', icon: ShieldCheck, label: 'Aprovações', desc: 'Transferências pendentes', roles: ['foreman'] },
  { to: '/usuarios', icon: CircleUser, label: 'Equipe', desc: 'Usuários', roles: ['admin'] },
  { to: '/configuracoes', icon: Settings, label: 'Config.', desc: 'Ajustes do sistema', roles: ['admin','controller','foreman','cowboy','supplementer','viewer'] },
];

export const MobileHome: React.FC<MobileHomeProps> = ({ profile }) => {
  const navigate = useNavigate();
  const firstName = profile?.full_name?.split(' ')[0] || 'Usuário';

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
              key={item.to}
              onClick={() => navigate(item.to)}
              className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
            >
              <Card className="border-border bg-card hover:border-signal/50 hover:shadow-sm transition-all duration-200 active:scale-[0.97] cursor-pointer rounded-none">
                <CardContent className="flex flex-col items-center justify-center gap-3 p-5 min-h-[130px]">
                  {/* Icon */}
                  <div className="flex items-center justify-center w-14 h-14 bg-secondary border border-border rounded-none">
                    <item.icon size={28} className="text-foreground" strokeWidth={1.5} />
                  </div>
                  {/* Label */}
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
    </div>
  );
};

export default MobileHome;
