import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Map as MapIcon,
  Users,
  Truck,
  Package,
  LogOut,
  CircleUser,
  PanelLeftClose,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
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
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
    if (onClose) onClose();
  };

  const menuItems = [
    { to: '/',             icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/pastos',       icon: MapIcon,         label: 'Pastos & Mapa' },
    { to: '/rebanho',      icon: Users,           label: 'Rebanho' },
    { to: '/distribuicao', icon: Truck,           label: 'Distribuição',    roles: ['admin', 'supplementer'] },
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
      <div className="sidebar-inner">
        {/* Header: Logo + Toggle */}
        <div className="sidebar-header">
          {!isCollapsed && (
            <div className="sidebar-logo">
              <img src={logo} alt="Máxima" style={{ height: '100%', display: 'block' }} />
            </div>
          )}
          {isCollapsed && (
            <div className="sidebar-logo" style={{ width: '32px' }}>
              <img src={logo} alt="M" style={{ height: '32px', width: '32px', objectFit: 'contain' }} />
            </div>
          )}
          
          <button 
            className="sidebar-collapse-btn" 
            onClick={onToggleCollapse}
            title={isCollapsed ? "Expandir menu" : "Recolher menu"}
          >
            <PanelLeftClose size={18} />
          </button>
        </div>

        {/* Section label */}
        <p className="sidebar-section-label">Módulos</p>

        {/* Nav */}
        <nav className="sidebar-nav">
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
              >
                <item.icon size={20} strokeWidth={2.2} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Footer: User + Logout */}
        <div className="sidebar-footer">
          {/* User info */}
          <div className="sidebar-user-info">
            <div className="icon-box" style={{ width: '34px', height: '34px', borderRadius: '8px', flexShrink: 0 }}>
              <CircleUser size={18} />
            </div>
            <div className="sidebar-user-text">
              <p style={{
                fontSize: '0.85rem',
                fontWeight: 700,
                color: 'var(--primary-dark)',
              }}>
                {profile?.full_name?.split(' ')[0] || 'Usuário'}
              </p>
              <p style={{
                fontSize: '0.62rem',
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
            className="nav-link"
            onClick={handleLogout}
            style={{ 
              width: '100%', 
              background: 'none', 
              border: 'none', 
              color: '#d05050',
              cursor: 'pointer',
              marginTop: '4px'
            }}
            title={isCollapsed ? "Sair" : ""}
          >
            <LogOut size={18} />
            <span>Sair do Sistema</span>
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
