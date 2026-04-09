import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Map as MapIcon, 
  Users, 
  Truck, 
  Package, 
  LogOut,
  CircleUser
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types';
import logo from '../assets/logo.svg';

interface SidebarProps {
  profile: Profile | null;
  isOpen?: boolean;
  onClose?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ profile, isOpen, onClose }) => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
    if (onClose) onClose();
  };

  const menuItems = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/pastos', icon: MapIcon, label: 'Pastos & Mapa' },
    { to: '/rebanho', icon: Users, label: 'Rebanho' },
    { to: '/distribuicao', icon: Truck, label: 'Distribuição', roles: ['admin', 'supplementer'] },
    { to: '/suplementos', icon: Package, label: 'Suplementos' },
    { to: '/usuarios', icon: CircleUser, label: 'Equipe', roles: ['admin'] },
  ];

  return (
    <aside className={`sidebar ${isOpen ? 'mobile-open' : ''}`}>
      <div className="logo" style={{ 
        marginBottom: '40px', 
        display: 'flex', 
        justifyContent: 'center',
        padding: '0 10px'
      }}>
        <img src={logo} alt="Máxima Agronegócios" style={{ width: '100%', maxWidth: '200px' }} />
      </div>

      <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {menuItems.map((item) => {
          if (item.roles && profile && !item.roles.includes(profile.role)) return null;
          
          return (
            <NavLink 
              key={item.to}
              to={item.to} 
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <item.icon size={20} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div style={{ marginTop: 'auto', paddingTop: '24px' }}>
        <div className="card" style={{ 
          padding: '16px', 
          marginBottom: '16px', 
          background: 'var(--bg-beige-light)',
          borderRadius: '16px',
          border: '1px solid var(--glass-border)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px'
        }}>
          <div className="icon-box" style={{ width: '40px', height: '40px', borderRadius: '10px' }}>
            <CircleUser size={20} />
          </div>
          <div style={{ overflow: 'hidden' }}>
            <p style={{ 
              fontSize: '0.9rem', 
              fontWeight: '800', 
              color: 'var(--primary-dark)', 
              marginBottom: '0',
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis'
            }}>
              {profile?.full_name?.split(' ')[0]}
            </p>
            <p style={{ 
              fontSize: '0.7rem', 
              color: 'var(--support-green-light)', 
              fontWeight: '700', 
              textTransform: 'uppercase', 
              letterSpacing: '0.05em' 
            }}>
              {profile?.role}
            </p>
          </div>
        </div>
        
        <button onClick={handleLogout} className="nav-link" style={{ 
          background: 'none', 
          border: 'none', 
          width: '100%', 
          cursor: 'pointer',
          color: '#e74c3c',
          padding: '12px 16px',
          justifyContent: 'flex-start'
        }}>
          <LogOut size={20} />
          <span>Encerrar Sessão</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;

