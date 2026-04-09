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
  ChevronsLeft,
  ChevronsRight,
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
          <div className="sidebar-logo">
            <img 
              src={logo} 
              alt="Máxima Agronegócios" 
              style={{ 
                height: isCollapsed ? '32px' : '40px',
                width: 'auto',
                display: 'block',
                transition: 'all 0.3s ease'
              }} 
            />
          </div>
          
          <button 
            className="sidebar-collapse-btn" 
            onClick={onToggleCollapse}
            title={isCollapsed ? "Expandir menu" : "Recolher menu"}
          >
            {isCollapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
          </button>
        </div>

        {/* Section label */}
        {!isCollapsed && <p className="sidebar-section-label">Módulos</p>}

        {/* Nav */}
        <nav className="sidebar-nav">
          {menuItems.map((item) => {
            // If roles are defined and user doesn't have one, hide the item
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
            <div className="icon-box" style={{ 
              width: '38px', 
              height: '38px', 
              borderRadius: '10px', 
              flexShrink: 0,
              background: 'var(--primary-neon)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <CircleUser size={20} style={{ color: 'white' }} />
            </div>
            <div className="sidebar-user-text">
              <p style={{
                fontSize: '0.9rem',
                fontWeight: 700,
                color: 'var(--primary-dark)',
                marginBottom: '2px'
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
              transition: 'all 0.2s ease'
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