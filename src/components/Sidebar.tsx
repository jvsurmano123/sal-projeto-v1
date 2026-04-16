import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Map as MapIcon,
  Users,
  Package,
  LogOut,
  CircleUser,
  ChevronsLeft,
  ChevronsRight,
  Tractor,
  Archive,
  MoveRight,
  History,
  ShieldCheck
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { TransferService } from '../services/transferService';
import SyncStatus from './SyncStatus';
import type { Profile } from '../types';
import Logo from './Logo';
import { useTheme } from '../hooks/useTheme';

interface SidebarProps {
  profile: Profile | null;
  isOpen?: boolean;
  isCollapsed?: boolean;
  onClose?: () => void;
  onToggleCollapse?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  profile,
  isOpen,
  isCollapsed,
  onClose,
  onToggleCollapse
}) => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const [pendingApprovals, setPendingApprovals] = React.useState(0);
  
  React.useEffect(() => {
    const fetchPendingCount = async () => {
      if (profile?.id && profile.role === 'foreman') {
        try {
          const count = await TransferService.contarAprovacoesPendentes(
            profile.id,
            profile.retiro_ids
          );
          setPendingApprovals(count);
        } catch (err) {
          console.error('Erro ao buscar contagem de aprovações:', err);
        }
      }
    };

    fetchPendingCount();
    
    // Sincronização em Tempo Real (Realtime)
    let subscription: any;
    if (profile?.id && profile.role === 'foreman') {
      subscription = TransferService.subscribeApprovals(
        profile.id,
        profile.retiro_ids,
        () => {
          fetchPendingCount();
        }
      );
    }
    
    // Listener para eventos locais
    const handleUpdate = () => fetchPendingCount();
    window.addEventListener('update-approvals-count', handleUpdate);
    
    return () => {
      window.removeEventListener('update-approvals-count', handleUpdate);
      if (subscription) subscription.unsubscribe();
    };
  }, [profile?.id, profile?.role, profile?.retiro_ids?.join(',')]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
    if (onClose) onClose();
  };

  const menuItems = [
    { to: '/',             icon: LayoutDashboard, label: 'Dashboard',    roles: ['admin', 'controller', 'foreman'] },
    { to: '/pastos',       icon: MapIcon,         label: 'Pastos & Mapa', roles: ['admin', 'controller', 'foreman', 'cowboy'] },
    { to: '/rebanho',      icon: Users,           label: 'Rebanho',      roles: ['admin', 'controller', 'foreman', 'cowboy'] },
    { to: '/campo',        icon: Tractor,         label: 'Modo Campo',   roles: ['admin', 'controller', 'cowboy', 'supplementer'] },
    { to: '/historico',    icon: Archive,         label: 'Histórico',    roles: ['admin', 'controller'] },
    { to: '/transferencia',   icon: MoveRight,       label: 'Transferir Lotes', roles: ['admin', 'controller', 'foreman', 'cowboy'] },
    { to: '/transferencias',  icon: History,         label: 'Histórico de Transferências', roles: ['admin', 'controller', 'foreman'] },
    { 
      to: '/aprovacoes',     
      icon: ShieldCheck,      
      label: 'Aprovações',    
      roles: ['foreman'],
      badge: pendingApprovals > 0 ? pendingApprovals : null
    },
    { to: '/suplementos',  icon: Package,         label: 'Suplementos',  roles: ['admin', 'controller'] },
    { to: '/usuarios',     icon: CircleUser,      label: 'Equipe',       roles: ['admin'] },
  ];

  // Build class string
  const sidebarClass = [
    'sidebar',
    isOpen ? 'mobile-open' : '',
    isCollapsed ? 'collapsed' : '',
  ].filter(Boolean).join(' ');

  return (
    <aside className={sidebarClass}>
      <div className="sidebar-inner" style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        height: '100%', 
        overflow: 'hidden' 
      }}>
        {/* Header: Logo + Toggle */}
        <div
          className="sidebar-header"
          style={{
            display: 'flex',
            flexDirection: isCollapsed ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: isCollapsed ? 'center' : 'space-between',
            padding: isCollapsed ? '16px 8px' : '16px 24px',
            gap: isCollapsed ? '12px' : '8px',
            transition: 'all 0.3s ease',
            flexShrink: 0,
          }}
        >
          <div
            className="sidebar-logo logo-container"
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              maxWidth: '100%',
              transition: 'all 0.3s ease',
            }}
          >
            <Logo
              style={{
                height: isCollapsed ? '28px' : '40px',
                width: 'auto',
                maxWidth: '100%',
                display: 'block',
                transition: 'all 0.3s ease'
              }}
            />
          </div>

          {!isCollapsed && (
            <div
              className="sidebar-header-actions"
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                flexShrink: 0,
              }}
            >
              <button
                type="button"
                className="sidebar-collapse-btn"
                onClick={onToggleCollapse}
                title="Recolher menu"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '6px',
                  borderRadius: '6px',
                  border: '1px solid var(--primary-neon)',
                  background: 'transparent',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  color: 'var(--primary-dark)',
                  opacity: 0.8,
                  flexShrink: 0,
                }}
              >
                <ChevronsLeft size={18} />
              </button>
            </div>
          )}
        </div>

        {/* Section label */}
        {!isCollapsed && <p className="sidebar-section-label">Módulos</p>}

        {/* Nav */}
        <nav
          className="sidebar-nav"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: isCollapsed ? '8px 4px' : '8px 16px',
            alignItems: 'stretch',
          }}
        >
          {isCollapsed && (
            <button
              type="button"
              className="nav-link sidebar-inline-tool"
              onClick={onToggleCollapse}
              title="Expandir menu"
              style={{
                justifyContent: 'center',
                padding: '10px 0',
                gap: 0,
              }}
            >
              <ChevronsRight size={20} strokeWidth={2.2} />
            </button>
          )}
          {menuItems.map((item) => {
            if (item.roles && profile && !item.roles.includes(profile.role)) return null;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={onClose}
                title={isCollapsed ? item.label : ''}
                style={{
                  justifyContent: isCollapsed ? 'center' : 'flex-start',
                  padding: isCollapsed ? '10px 0' : '10px 12px',
                  gap: isCollapsed ? '0' : '12px'
                }}
              >
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <item.icon size={20} strokeWidth={2.2} />
                  {('badge' in item) && item.badge && isCollapsed && (
                    <span style={{
                      position: 'absolute',
                      top: '-6px',
                      right: '-6px',
                      background: 'var(--accent-brown)',
                      color: 'white',
                      fontSize: '9px',
                      fontWeight: 900,
                      width: '16px',
                      height: '16px',
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: '2px solid var(--sidebar-bg)'
                    }}>
                      {item.badge}
                    </span>
                  )}
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flex: isCollapsed ? '0 0 0' : '1 1 auto',
                    width: isCollapsed ? 0 : '100%',
                    minWidth: isCollapsed ? 0 : undefined,
                    opacity: isCollapsed ? 0 : 1,
                    overflow: 'hidden',
                    pointerEvents: isCollapsed ? 'none' : undefined,
                    transition: 'all 0.2s ease',
                  }}
                >
                  <span>{item.label}</span>
                  {('badge' in item) && item.badge && !isCollapsed && (
                    <span style={{
                      background: 'var(--accent-brown)',
                      color: 'white',
                      fontSize: '0.65rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '12px',
                      minWidth: '20px',
                      textAlign: 'center'
                    }}>
                      {item.badge}
                    </span>
                  )}
                </div>
              </NavLink>
            );
          })}

          {/* Sync Status Overlay */}
          <SyncStatus isCollapsed={isCollapsed} />

          {/* Tema: último item — chave liga / desliga (escuro = ligado) */}
          <div
            className={`sidebar-theme-row ${isCollapsed ? 'sidebar-theme-row--collapsed' : ''}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              gap: '12px',
              padding: isCollapsed ? '10px 0' : '10px 12px',
              borderRadius: '14px',
              flexShrink: 0,
            }}
          >
            {!isCollapsed && (
              <span className="sidebar-theme-label">Modo escuro</span>
            )}
            <button
              type="button"
              className={`theme-switch ${theme === 'dark' ? 'theme-switch--on' : ''}`}
              role="switch"
              aria-checked={theme === 'dark'}
              onClick={toggleTheme}
              title={
                theme === 'dark'
                  ? 'Modo escuro ligado — clique para desligar'
                  : 'Modo escuro desligado — clique para ligar'
              }
            >
              <span className="theme-switch__thumb" aria-hidden />
            </button>
          </div>
        </nav>

        {/* Footer: User + Logout */}
        <div className="sidebar-footer" style={{ 
          padding: isCollapsed ? '12px 8px' : '16px 24px', 
          borderTop: '1px solid var(--border-color)',
          flexShrink: 0
        }}>
          {/* User info */}
          <div className="sidebar-user-info" style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: isCollapsed ? 'center' : 'flex-start',
            gap: '12px',
            marginBottom: isCollapsed ? '8px' : '12px'
          }}>
            <div className="icon-box" style={{ 
              width: '38px', 
              height: '38px', 
              borderRadius: '10px', 
              flexShrink: 0,
              background: 'var(--brand-gradient)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(40, 59, 47, 0.2)'
            }}>
              <CircleUser size={20} style={{ color: 'white' }} />
            </div>
            <div className="sidebar-user-text" style={{ 
              opacity: isCollapsed ? 0 : 1, 
              width: isCollapsed ? 0 : 'auto', 
              overflow: 'hidden',
              transition: 'all 0.2s ease'
            }}>
              <p style={{
                fontSize: '0.9rem',
                fontWeight: 700,
                color: 'var(--text-primary, var(--primary-dark))',
                marginBottom: '2px',
                whiteSpace: 'nowrap'
              }}>
                {profile?.full_name?.split(' ')[0] || 'Usuário'}
              </p>
              <p className="role-text" style={{
                fontSize: '0.65rem',
                color: 'var(--text-secondary, var(--support-green-light))',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}>
                {profile?.role || '—'}
              </p>
            </div>
          </div>

          {/* Logout */}
          <button
            className="nav-link logout-btn"
            onClick={handleLogout}
            style={{ 
              width: '100%', 
              background: 'none', 
              border: 'none', 
              color: '#d05050',
              cursor: 'pointer',
              marginTop: '8px',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'flex-start',
              padding: isCollapsed ? '10px 0' : '10px 12px',
              gap: isCollapsed ? '0' : '12px'
            }}
            title={isCollapsed ? "Sair" : ""}
          >
            <LogOut size={18} />
            <span style={{ opacity: isCollapsed ? 0 : 1, width: isCollapsed ? 0 : 'auto', overflow: 'hidden', transition: 'all 0.2s ease' }}>Sair do Sistema</span>
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;