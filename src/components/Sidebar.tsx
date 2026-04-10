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
  Archive
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getPendingCount } from '../lib/offlineSync';
import type { Profile } from '../types';
import logo from '../assets/logo.svg';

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
  const [pendingCount, setPendingCount] = React.useState(0);
  const navigate = useNavigate();

  React.useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;

    const updateCount = async () => {
      const count = await getPendingCount();
      setPendingCount(count);
      
      if (interval) clearInterval(interval);
      if (count > 0) {
        interval = setInterval(updateCount, 30000);
      }
    };
    
    updateCount();
    
    window.addEventListener('sync-completed', updateCount);
    window.addEventListener('sync-queued', updateCount);
    window.addEventListener('online', updateCount);
    
    return () => {
      if (interval) clearInterval(interval);
      window.removeEventListener('sync-completed', updateCount);
      window.removeEventListener('sync-queued', updateCount);
      window.removeEventListener('online', updateCount);
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
    if (onClose) onClose();
  };

  const menuItems = [
    { to: '/',             icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/pastos',       icon: MapIcon,         label: 'Pastos & Mapa' },
    { to: '/rebanho',      icon: Users,           label: 'Rebanho' },
    { to: '/campo',        icon: Tractor,         label: 'Modo Campo' },
    { to: '/historico',    icon: Archive,         label: 'Histórico' },
    { to: '/suplementos',  icon: Package,         label: 'Suplementos' },
    { to: '/usuarios',     icon: CircleUser,      label: 'Equipe',          roles: ['admin'] },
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
        <div className="sidebar-header" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCollapsed ? 'center' : 'space-between',
          padding: isCollapsed ? '16px 8px' : '16px 24px',
          gap: '8px',
          transition: 'all 0.3s ease',
          flexShrink: 0
        }}>
          <div className="sidebar-logo" style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            width: isCollapsed ? '100%' : 'auto',
            transition: 'all 0.3s ease'
          }}>
            <img 
              src={logo} 
              alt="Máxima Agronegócios" 
              style={{ 
                height: isCollapsed ? '28px' : '40px',
                width: 'auto',
                maxWidth: '100%',
                display: 'block',
                transition: 'all 0.3s ease',
                objectFit: 'contain'
              }} 
            />
          </div>
          
          <button 
            className="sidebar-collapse-btn" 
            onClick={onToggleCollapse}
            title={isCollapsed ? "Expandir menu" : "Recolher menu"}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '6px',
              borderRadius: '6px',
              border: '1px solid var(--primary-neon)',
              background: isCollapsed ? 'var(--card-bg)' : 'transparent',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              color: 'var(--primary-dark)',
              opacity: isCollapsed ? 1 : 0.8,
              flexShrink: 0
            }}
          >
            {isCollapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={18} />}
          </button>
        </div>

        {/* Section label */}
        {!isCollapsed && <p className="sidebar-section-label">Módulos</p>}

        {/* Nav */}
        <nav className="sidebar-nav" style={{ flex: 1, overflowY: 'auto', padding: isCollapsed ? '8px 4px' : '8px 16px' }}>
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
                <item.icon size={20} strokeWidth={2.2} />
                <span style={{ opacity: isCollapsed ? 0 : 1, width: isCollapsed ? 0 : 'auto', overflow: 'hidden', transition: 'all 0.2s ease' }}>{item.label}</span>
              </NavLink>
            );
          })}
          
          {/* Sync Status Overlay */}
          {pendingCount > 0 && (
            <div 
              className="sync-status-indicator"
              style={{
                marginTop: '16px',
                padding: isCollapsed ? '8px 0' : '12px',
                background: 'rgba(255, 171, 0, 0.1)',
                border: '1px solid rgba(255, 171, 0, 0.3)',
                borderRadius: '12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: isCollapsed ? 'center' : 'stretch',
                gap: '8px',
                animation: 'pulse-subtle 2s infinite ease-in-out',
                margin: isCollapsed ? '16px 4px 0' : '16px 12px 0'
              }}
            >
              <div style={{
                boxShadow: '0 0 8px #ffab00',
                animation: 'pulse 1.5s infinite'
              }} />
              {!isCollapsed && (
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: '0.75rem', fontWeight: 800, color: '#ffab00', marginBottom: '2px' }}>
                    SINCRO PENDENTE
                  </p>
                  <p style={{ fontSize: '0.65rem', color: 'rgba(255, 171, 0, 0.8)' }}>
                    {pendingCount} registros aguardando rede
                  </p>
                </div>
              )}
            </div>
          )}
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
                color: 'var(--primary-dark)',
                marginBottom: '2px',
                whiteSpace: 'nowrap'
              }}>
                {profile?.full_name?.split(' ')[0] || 'Usuário'}
              </p>
              <p style={{
                fontSize: '0.65rem',
                color: 'var(--support-green-light)',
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