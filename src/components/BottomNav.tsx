import React from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Map as MapIcon, Tractor, Archive,
  LogOut, Sun, Moon, ArrowRightLeft, ShieldCheck,
  Package, CircleUser, Settings, History, Warehouse, RefreshCw
} from 'lucide-react';
import { CowIcon } from './icons/CowIcon';
import type { Profile } from '../types';
import { supabase } from '../lib/supabase';
import { TransferService } from '../services/transferService';
import { useTheme } from '../hooks/useTheme';
import { getPendingCount } from '../lib/offlineSync';
import { podeAprovarTransferencias } from '@/features/auth/permissoes';

interface BottomNavProps {
  profile: Profile | null;
  /**
   * Logout com limpeza dos dados locais (AppLayout passa o `useSair`).
   * Sem ele, só encerra a sessão.
   */
  onLogout?: () => void;
}

const BottomNav: React.FC<BottomNavProps> = ({ profile, onLogout }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [pendingApprovals, setPendingApprovals] = React.useState(0);
  const [isOnline, setIsOnline] = React.useState(navigator.onLine);
  const [syncPendingCount, setSyncPendingCount] = React.useState(0);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const touchStartX = React.useRef(0);
  const scrollStartX = React.useRef(0);

  // Conectividade: eventos de navegador
  React.useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Sync pending count
  React.useEffect(() => {
    const updateSyncCount = async () => {
      try {
        const count = await getPendingCount();
        setSyncPendingCount(count);
      } catch {
        // silencioso — offlineSync pode não estar disponível
      }
    };
    updateSyncCount();

    const handleSyncQueued = () => updateSyncCount();
    const handleSyncCompleted = () => updateSyncCount();

    window.addEventListener('sync-queued', handleSyncQueued);
    window.addEventListener('sync-completed', handleSyncCompleted);

    return () => {
      window.removeEventListener('sync-queued', handleSyncQueued);
      window.removeEventListener('sync-completed', handleSyncCompleted);
    };
  }, []);

  React.useEffect(() => {
    const updateApprovals = async () => {
      if (profile?.id && podeAprovarTransferencias(profile.role)) {
        const count = await TransferService.contarAprovacoesPendentes(profile.id, profile.retiro_ids);
        setPendingApprovals(count);
      }
    };
    updateApprovals();
    let subscription: any;
    if (profile?.id && podeAprovarTransferencias(profile.role)) {
      subscription = TransferService.subscribeApprovals(profile.id, profile.retiro_ids, updateApprovals);
    }
    window.addEventListener('update-approvals-count', updateApprovals);
    return () => {
      window.removeEventListener('update-approvals-count', updateApprovals);
      if (subscription) subscription.unsubscribe();
    };
  }, [profile?.id, profile?.role, profile?.retiro_ids?.join(',')]);

  // Mantém o item ativo visível no menu horizontal quando a rota muda
  React.useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>(`[data-nav-to="${location.pathname}"]`);
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }
  }, [location.pathname]);

  const handleLogout = async () => {
    if (confirm('Deseja realmente sair do sistema?')) {
      if (onLogout) {
        onLogout();
        return;
      }
      await supabase.auth.signOut();
      navigate('/login');
    }
  };

  /* Touch swipe scroll */
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    scrollStartX.current = scrollRef.current?.scrollLeft || 0;
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (!scrollRef.current) return;
    const delta = touchStartX.current - e.touches[0].clientX;
    scrollRef.current.scrollLeft = scrollStartX.current + delta;
  };

  const menuItems = [
    { to: '/',               icon: LayoutDashboard, label: 'Início',       roles: ['admin','controller','foreman'] },
    { to: '/pastos',         icon: MapIcon,         label: 'Pastos',       roles: ['admin','controller','foreman','cowboy'] },
    { to: '/rebanho',        icon: CowIcon,           label: 'Rebanho',      roles: ['admin','controller','foreman','cowboy'] },
    { to: '/transferencia',  icon: ArrowRightLeft,  label: 'Transf.',      roles: ['admin','controller','foreman','cowboy'] },
    { to: '/campo',          icon: Tractor,         label: 'Campo',        roles: ['admin','controller','foreman','cowboy','supplementer'] },
    { to: '/historico',      icon: Archive,         label: 'Hist.',        roles: ['admin','controller','foreman'] },
    { to: '/confinamento',   icon: Warehouse,       label: 'Confin.',      roles: ['admin'] },
    { to: '/reposicao',      icon: RefreshCw,       label: 'Repos.',       roles: ['admin'] },
    { to: '/transferencias', icon: History,         label: 'Transf. Hist.',roles: ['admin','controller','foreman'] },
    { to: '/suplementos',    icon: Package,         label: 'Suplem.',      roles: ['admin','controller'] },
    { to: '/aprovacoes',     icon: ShieldCheck,     label: 'Aprovar',      roles: ['admin','controller','foreman'], badge: pendingApprovals > 0 ? pendingApprovals : null },
    { to: '/usuarios',       icon: CircleUser,      label: 'Equipe',       roles: ['admin'] },
    { to: '/configuracoes',  icon: Settings,        label: 'Config.',      roles: ['admin','controller','foreman','cowboy','supplementer','viewer'] },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden border-t border-border bg-background pb-[env(safe-area-inset-bottom)]"
      role="navigation"
      aria-label="Navegação principal"
    >
      {/* Indicador de conectividade */}
      <span
        role="status"
        aria-label={isOnline ? 'Conectado à internet' : 'Sem conexão com a internet'}
        className={`absolute top-1.5 right-2 w-2.5 h-2.5 rounded-full border border-border ${
          isOnline ? 'bg-signal' : 'bg-destructive'
        }`}
      />

      <div
        ref={scrollRef}
        className="flex items-center gap-1 overflow-x-auto px-1 py-2 no-scrollbar scroll-smooth"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
      >
        {menuItems.map(item => {
          if (item.roles && profile && !item.roles.includes(profile.role)) return null;
          return (
            <NavLink key={item.to} to={item.to} end={item.to === '/'}
              data-nav-to={item.to}
              aria-label={`Navegar para ${item.label}`}
              className="shrink-0">
              {({ isActive }) => (
                <div className={`flex flex-col items-center justify-center gap-1 w-[4.5rem] h-16 transition-colors ${
                  isActive ? 'text-signal' : 'text-muted-foreground hover:text-foreground'
                }`}>
                  <div className="relative">
                    {isActive && <div className="absolute -inset-1 bg-signal/10" />}
                    <item.icon size={22} className="relative" />
                    {item.badge && (
                      <span className="absolute -top-1.5 -right-3 flex h-4 min-w-4 items-center justify-center bg-destructive text-primary-foreground px-1">
                        <span className="text-[9px] font-black">{item.badge}</span>
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-semibold leading-none">{item.label}</span>
                  {isActive && <div className="h-0.5 w-5 bg-signal mt-0.5" />}
                </div>
              )}
            </NavLink>
          );
        })}

        {/* Badge de sync pendente */}
        {syncPendingCount > 0 && (
          <div
            className="shrink-0 flex flex-col items-center justify-center gap-1 w-[4.5rem] h-16 text-muted-foreground"
            role="status"
            aria-label={`${syncPendingCount} itens pendentes de sincronização`}
          >
            <div className="relative">
              <RefreshCw size={20} className="animate-spin" style={{ animationDuration: '2s' }} />
              <span className="absolute -top-1.5 -right-3 flex h-4 min-w-4 items-center justify-center bg-destructive text-primary-foreground px-1">
                <span className="text-[9px] font-black">{syncPendingCount > 99 ? '99+' : syncPendingCount}</span>
              </span>
            </div>
            <span className="text-[11px] font-semibold leading-none">Sync</span>
          </div>
        )}

        <div className="w-px h-8 bg-border mx-0.5 shrink-0" />

        <button onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
          className="shrink-0 flex flex-col items-center justify-center gap-1 w-[4.5rem] h-16 text-muted-foreground hover:text-foreground transition-colors cursor-pointer">
          {theme === 'dark' ? <Sun size={22} /> : <Moon size={22} />}
          <span className="text-[11px] font-semibold leading-none">Tema</span>
        </button>

        <button onClick={handleLogout}
          aria-label="Sair do sistema"
          className="shrink-0 flex flex-col items-center justify-center gap-1 w-[4.5rem] h-16 text-muted-foreground hover:text-destructive transition-colors cursor-pointer">
          <LogOut size={22} />
          <span className="text-[11px] font-semibold leading-none">Sair</span>
        </button>
      </div>
    </nav>
  );
};

export default BottomNav;
