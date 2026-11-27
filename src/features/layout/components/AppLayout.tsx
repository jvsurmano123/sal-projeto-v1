import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import {
  ChevronsLeft, LogOut,
  LayoutDashboard, Map as MapIcon, Tractor, Archive,
  MoveRight, History, ShieldCheck, Package, CircleUser, Settings,
  Sun, Moon, Warehouse, RefreshCw, CalendarRange
} from 'lucide-react';
import { CowIcon } from '../../../components/icons/CowIcon';
import { Badge } from '../../../components/ui/badge';
import { Avatar, AvatarFallback } from '../../../components/ui/avatar';
import logoMPng from '../../../assets/logo-m.png';
import { Switch } from '../../../components/ui/switch';
import BottomNav from '../../../components/BottomNav';
import ErrorBoundary from '../../../components/ErrorBoundary';
import Logo from '../../../components/Logo';
import { ContadorPendencias } from '../../pendencias/components/ContadorPendencias';
import { TransferService } from '../../../services/transferService';
import { useTheme } from '../../../hooks/useTheme';
import type { Profile } from '../../../types';
import { papeisDaRota } from '../../auth/permissoes';
import { useSair } from '../../auth/hooks/useSair';
import { podeAprovarTransferencias } from '@/features/auth/permissoes';

interface AppLayoutProps {
  profile: Profile | null;
  children?: React.ReactNode;
  isOffline?: boolean;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ profile, children, isOffline }) => {
  const [collapsed, setCollapsed] = React.useState(false);
  const [pendingApprovals, setPendingApprovals] = React.useState(0);
  const { theme, toggleTheme } = useTheme();

  React.useEffect(() => {
    if (!profile?.id || !podeAprovarTransferencias(profile.role)) return;
    const fetchCount = async () => {
      try {
        const count = await TransferService.contarAprovacoesPendentes(profile.id, profile.retiro_ids);
        setPendingApprovals(count);
      } catch {}
    };
    fetchCount();
    const sub = TransferService.subscribeApprovals(profile.id, profile.retiro_ids, fetchCount);
    return () => { sub?.unsubscribe?.(); };
  }, [profile?.id, profile?.role, profile?.retiro_ids?.join(',')]);

  // Logout: avisa se houver registros não enviados e limpa os dados locais do app.
  const { pedirSaida, dialogoSaida } = useSair();
  const handleLogout = () => { void pedirSaida(); };

  // Papéis vêm da tabela única PAPEIS_POR_ROTA (a mesma do guard de rotas).
  // O item "Dashboard" aponta para "/", mas segue o acesso de "/dashboard".
  const menuItems = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard', roles: papeisDaRota('/dashboard') },
    { to: '/pastos', icon: MapIcon, label: 'Pastos & Mapa', roles: papeisDaRota('/pastos') },
    { to: '/rebanho', icon: CowIcon, label: 'Rebanho', roles: papeisDaRota('/rebanho') },
    { to: '/campo', icon: Tractor, label: 'Modo Campo', roles: papeisDaRota('/campo') },
    { to: '/historico', icon: Archive, label: 'Histórico', roles: papeisDaRota('/historico') },
    { to: '/confinamento', icon: Warehouse, label: 'Confinamento', roles: papeisDaRota('/confinamento') },
    { to: '/reposicao', icon: RefreshCw, label: 'Reposição', roles: papeisDaRota('/reposicao') },
    { to: '/plano-tatico', icon: CalendarRange, label: 'Plano tático', roles: papeisDaRota('/plano-tatico') },
    { to: '/transferencia', icon: MoveRight, label: 'Transferir', roles: papeisDaRota('/transferencia') },
    { to: '/transferencias', icon: History, label: 'Transferências', roles: papeisDaRota('/transferencias') },
    { to: '/aprovacoes', icon: ShieldCheck, label: 'Aprovações', roles: papeisDaRota('/aprovacoes'), badge: pendingApprovals > 0 ? pendingApprovals : null },
    { to: '/suplementos', icon: Package, label: 'Suplementos', roles: papeisDaRota('/suplementos') },
    { to: '/usuarios', icon: CircleUser, label: 'Equipe', roles: papeisDaRota('/usuarios') },
    { to: '/configuracoes', icon: Settings, label: 'Configurações', roles: papeisDaRota('/configuracoes') },
  ];

  const firstName = profile?.full_name?.split(' ')[0] || 'Usuário';
  const userInitial = profile?.full_name?.charAt(0) || 'U';

  // h-dvh (e não h-screen/100vh): no navegador do celular 100vh inclui a área atrás
  // da barra de endereço, e o fim da página ficava escondido sob o menu inferior.
  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {isOffline && (
        <div
          role="alert"
          aria-live="polite"
          className="fixed top-0 left-0 right-0 z-[9999] flex items-center justify-center gap-2 px-4 py-1.5 text-xs font-bold tracking-wider text-center bg-destructive text-destructive-foreground border-b border-destructive"
        >
          <span>MODO OFFLINE — Dados salvos localmente serão sincronizados quando reconectar</span>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className={`hidden md:flex flex-col shrink-0 border-r border-border bg-sidebar transition-all duration-300 ${
        collapsed ? 'w-[4rem]' : 'w-[16.5rem]'
      } ${isOffline ? 'pt-[30px]' : ''}`}>
        <div className="flex h-full flex-col select-none">
          {collapsed ? (
            <div className="flex items-center justify-center h-14 shrink-0">
              <button onClick={() => setCollapsed(false)}
                className="flex items-center justify-center w-9 h-9 transition-all cursor-pointer"
                title="Expandir">
                <img src={logoMPng} alt="Máxima" className="w-12 h-12 object-contain" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 px-5 h-14 shrink-0 border-b border-border">
              <Logo style={{ height: '32px', width: 'auto' }} />
              <button onClick={() => setCollapsed(true)}
                className="ml-auto flex items-center justify-center w-8 h-8 border border-border hover:bg-muted transition-all cursor-pointer"
                title="Recolher"><ChevronsLeft size={16} className="text-muted-foreground" /></button>
            </div>
          )}
          <nav className="flex-1 overflow-y-auto px-3 py-3">
            {!collapsed && <p className="px-3 mb-2 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-muted-foreground/85">Módulos</p>}
            <ul className="flex flex-col gap-0.5">
              {menuItems.map(item => {
                if (item.roles && profile && !item.roles.includes(profile.role)) return null;
                return (
                  <li key={item.to}>
                    <NavLink to={item.to} end={item.to === '/'}
                      className={({ isActive }) => `relative flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors ${
                        isActive ? 'bg-signal/10 text-signal' : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground'
                      } ${collapsed ? 'justify-center' : ''}`}
                      title={collapsed ? item.label : undefined}>
                      {({ isActive }) => (<>
                        <item.icon size={20} className={`shrink-0 ${isActive ? 'text-signal' : 'text-sidebar-foreground/60'}`} />
                        {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                        {!collapsed && item.badge != null && (
                          <Badge variant="destructive" className="h-5 min-w-5 justify-center px-1 text-[0.65rem]">{item.badge}</Badge>
                        )}
                        {collapsed && item.badge != null && (
                          <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center bg-destructive text-primary-foreground"><span className="text-[8px] font-black">{item.badge}</span></span>
                        )}
                      </>)}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="shrink-0 border-t border-border">
            {collapsed ? (
              <div className="flex justify-center py-3">
                <button onClick={toggleTheme} className="flex items-center justify-center w-8 h-8 border border-border hover:bg-muted transition-all cursor-pointer"
                  title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}>
                  {theme === 'dark' ? <Sun size={15} className="text-muted-foreground" /> : <Moon size={15} className="text-muted-foreground" />}
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-sm text-sidebar-foreground/80">Modo escuro</span>
                <Switch checked={theme === 'dark'} onCheckedChange={toggleTheme} />
              </div>
            )}
            {collapsed ? (
              <div className="flex justify-center pb-3">
                <button onClick={handleLogout} className="flex items-center justify-center w-8 h-8 border border-border hover:bg-destructive/10 transition-all cursor-pointer" title="Sair">
                  <LogOut size={15} className="text-muted-foreground hover:text-destructive" />
                </button>
              </div>
            ) : (
              <div className="pb-3">
                <div className="flex items-center gap-3 px-4 py-3">
                  <Avatar className="h-9 w-9 shrink-0 ring-1 ring-border">
                    <AvatarFallback className="bg-signal/10 text-signal text-sm font-bold">{userInitial}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold leading-tight truncate text-sidebar-foreground">{firstName}</p>
                    <p className="text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">{profile?.role || '—'}</p>
                  </div>
                </div>
                <div className="px-3">
                  <button onClick={handleLogout} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-all cursor-pointer">
                    <LogOut size={16} /><span>Sair do Sistema</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Area */}
      <div className={`flex flex-1 flex-col min-w-0 ${isOffline ? 'pt-[30px]' : ''}`}>
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background px-4 py-3 md:hidden">
          <Logo style={{ height: '26px', width: 'auto' }} />
        </header>
        {/* Pendências da outbox: "N aguardando envio · N com problema" (some quando não há nada). */}
        <ContadorPendencias />
        <div className="flex-1 overflow-y-auto pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-0 p-4 md:p-6">
          <ErrorBoundary>
            <React.Suspense fallback={<div className="flex items-center justify-center h-[60vh] text-foreground font-bold" style={{ fontFamily: 'var(--font-display)' }}>Carregando módulo...</div>}>
              {children || <Outlet />}
            </React.Suspense>
          </ErrorBoundary>
        </div>
        <BottomNav profile={profile} onLogout={handleLogout} />
      </div>
      {dialogoSaida}
    </div>
  );
};
