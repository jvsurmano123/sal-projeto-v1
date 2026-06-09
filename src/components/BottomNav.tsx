import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Map as MapIcon,
  Users,
  Tractor,
  Archive,
  Package,
  CircleUser,
  RefreshCw,
  LogOut,
  Sun,
  Moon,
  ArrowRightLeft,
  History,
  ShieldCheck
} from 'lucide-react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import type { Profile } from '../types';
import { getPendingCount } from '../lib/offlineSync';
import { supabase } from '../lib/supabase';
import { TransferService } from '../services/transferService';
import { useTheme } from '../hooks/useTheme';

interface BottomNavProps {
  profile: Profile | null;
}

const BottomNav: React.FC<BottomNavProps> = ({ profile }) => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [pendingCount, setPendingCount] = React.useState(0);
  const [pendingApprovals, setPendingApprovals] = React.useState(0);
  const [isSyncing, setIsSyncing] = React.useState(false);

  React.useEffect(() => {
    const update = async () => {
      const count = await getPendingCount();
      setPendingCount(count);
    };

    const handleStatusChange = (e: any) => {
      setIsSyncing(e.detail?.status === 'syncing');
      update();
    };

    const updateApprovals = async () => {
      if (profile?.id && profile.role === 'foreman') {
        const count = await TransferService.contarAprovacoesPendentes(
          profile.id,
          profile.retiro_ids
        );
        setPendingApprovals(count);
      }
    };

    update();
    updateApprovals();

    // Sincronização em Tempo Real (Realtime)
    let subscription: any;
    if (profile?.id && profile.role === 'foreman') {
      subscription = TransferService.subscribeApprovals(
        profile.id,
        profile.retiro_ids,
        () => {
          updateApprovals();
        }
      );
    }

    window.addEventListener('sync-status-change', handleStatusChange);
    window.addEventListener('sync-completed', update);
    window.addEventListener('update-approvals-count', updateApprovals);

    return () => {
      window.removeEventListener('sync-status-change', handleStatusChange);
      window.removeEventListener('sync-completed', update);
      window.removeEventListener('update-approvals-count', updateApprovals);
      if (subscription) subscription.unsubscribe();
    };
  }, [profile?.id, profile?.role, profile?.retiro_ids?.join(',')]);

  const handleLogout = async () => {
    if (confirm('Deseja realmente sair do sistema?')) {
      await supabase.auth.signOut();
      navigate('/login');
    }
  };

  const menuItems = [
    { to: '/',             icon: LayoutDashboard, label: 'Início',    roles: ['admin', 'controller', 'foreman'] },
    { to: '/pastos',       icon: MapIcon,         label: 'Pastos',    roles: ['admin', 'controller', 'foreman', 'cowboy'] },
    { to: '/rebanho',      icon: Users,           label: 'Gado',      roles: ['admin', 'controller', 'foreman', 'cowboy'] },
    { to: '/transferencia', icon: ArrowRightLeft, label: 'Transferir', roles: ['admin', 'controller', 'foreman', 'cowboy'] },
    { to: '/campo',        icon: Tractor,         label: 'Campo',     roles: ['admin', 'controller', 'cowboy', 'supplementer'] },
    { to: '/historico',    icon: Archive,         label: 'Histórico', roles: ['admin', 'controller'], badge: pendingCount > 0 ? pendingCount : null },
    { to: '/transferencias', icon: History,       label: 'Transf.',   roles: ['admin', 'controller', 'foreman'] },
    {
      to: '/aprovacoes',
      icon: ShieldCheck,
      label: 'Aprovar',
      roles: ['foreman'],
      badge: pendingApprovals > 0 ? pendingApprovals : null
    },
    { to: '/suplementos',  icon: Package,         label: 'Produtos',  roles: ['admin', 'controller'] },
    { to: '/usuarios',     icon: CircleUser,      label: 'Equipe',    roles: ['admin'] },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t bg-background px-1 py-1 md:hidden">
      {menuItems.map((item) => {
        if (item.roles && profile && !item.roles.includes(profile.role)) return null;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
          >
            {({ isActive }) => (
              <Button
                variant={isActive ? 'secondary' : 'ghost'}
                size="sm"
                className="flex flex-col items-center gap-1 h-auto px-2 py-2 text-[10px]"
              >
                <div className="relative">
                  {isSyncing && item.to === '/historico' ? (
                    <RefreshCw className="h-5 w-5 animate-spin" />
                  ) : (
                    <item.icon className="h-5 w-5" />
                  )}
                  {item.badge && (
                    <Badge
                      variant="destructive"
                      className="absolute -right-2 -top-1.5 h-4 min-w-4 justify-center rounded-full p-0 text-[9px]"
                    >
                      {item.badge}
                    </Badge>
                  )}
                </div>
                <span>{item.label}</span>
              </Button>
            )}
          </NavLink>
        );
      })}

      <Separator orientation="vertical" className="h-8" />

      <Button
        variant="ghost"
        size="sm"
        className="flex flex-col items-center gap-1 h-auto px-2 py-2 text-[10px]"
        onClick={toggleTheme}
      >
        {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        <span>Tema</span>
      </Button>

      <Button
        variant="ghost"
        size="sm"
        className="flex flex-col items-center gap-1 h-auto px-2 py-2 text-[10px] text-destructive hover:text-destructive"
        onClick={handleLogout}
      >
        <LogOut className="h-5 w-5" />
        <span>Sair</span>
      </Button>
    </nav>
  );
};

export default BottomNav;
