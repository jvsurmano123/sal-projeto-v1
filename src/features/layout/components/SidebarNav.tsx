import React from 'react';
import { NavLink } from 'react-router-dom';
import { Badge } from '../../../components/ui/badge';
import { SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '../../../components/ui/sidebar';
import {
  LayoutDashboard, Map as MapIcon, Users, Tractor, Archive,
  MoveRight, History, ShieldCheck, Package, CircleUser, Settings
} from 'lucide-react';
import type { Profile } from '../../../types';

interface SidebarNavProps {
  profile: Profile | null;
  isCollapsed: boolean;
  pendingApprovals: number;
  onNavigate?: () => void;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({ profile, isCollapsed, pendingApprovals, onNavigate }) => {
  const menuItems = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard', roles: ['admin', 'controller', 'foreman'] },
    { to: '/pastos', icon: MapIcon, label: 'Pastos & Mapa', roles: ['admin', 'controller', 'foreman', 'cowboy'] },
    { to: '/rebanho', icon: Users, label: 'Rebanho', roles: ['admin', 'controller', 'foreman', 'cowboy'] },
    { to: '/campo', icon: Tractor, label: 'Modo Campo', roles: ['admin', 'controller', 'cowboy', 'supplementer'] },
    { to: '/historico', icon: Archive, label: 'Histórico', roles: ['admin', 'controller'] },
    { to: '/transferencia', icon: MoveRight, label: 'Transferir Lotes', roles: ['admin', 'controller', 'foreman', 'cowboy'] },
    { to: '/transferencias', icon: History, label: 'Histórico de Transferências', roles: ['admin', 'controller', 'foreman'] },
    { to: '/aprovacoes', icon: ShieldCheck, label: 'Aprovações', roles: ['foreman'], badge: pendingApprovals > 0 ? pendingApprovals : null },
    { to: '/suplementos', icon: Package, label: 'Suplementos', roles: ['admin', 'controller'] },
    { to: '/usuarios', icon: CircleUser, label: 'Equipe', roles: ['admin'] },
    { to: '/configuracoes', icon: Settings, label: 'Configurações', roles: ['admin'] },
  ];

  return (
    <SidebarMenu>
      {menuItems.map((item) => {
        if (item.roles && profile && !item.roles.includes(profile.role)) return null;
        return (
          <SidebarMenuItem key={item.to}>
            <SidebarMenuButton asChild isActive={false} tooltip={isCollapsed ? item.label : undefined}>
              <NavLink
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `flex items-center gap-3 ${isActive ? 'bg-accent text-accent-foreground' : ''}`}
                onClick={onNavigate}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                {!isCollapsed && <span className="flex-1">{item.label}</span>}
                {!isCollapsed && item.badge && (
                  <Badge variant="destructive" className="ml-auto h-5 min-w-5 justify-center rounded-full px-1 text-[0.65rem]">
                    {item.badge}
                  </Badge>
                )}
                {isCollapsed && item.badge && (
                  <Badge variant="destructive" className="absolute -right-1 -top-1 h-4 min-w-4 justify-center rounded-full p-0 text-[9px]">
                    {item.badge}
                  </Badge>
                )}
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
};
