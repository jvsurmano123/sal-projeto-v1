import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Map as MapIcon, 
  Users, 
  Truck, 
  Package, 
  LogOut,
  Users as TeamIcon
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types';
import logo from '../assets/logo.svg';

interface SidebarProps {
  profile: Profile | null;
}

const Sidebar: React.FC<SidebarProps> = ({ profile }) => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  return (
    <aside className="sidebar">
      <div className="logo" style={{ 
        marginBottom: '48px', 
        display: 'flex', 
        justifyContent: 'center',
        padding: '0 10px'
      }}>
        <img src={logo} alt="Máxima Agronegócios" style={{ width: '100%', maxWidth: '180px' }} />
      </div>

      <nav style={{ flex: 1 }}>
        <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <LayoutDashboard size={18} />
          <span>Dashboard</span>
        </NavLink>

        <NavLink to="/pastos" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <MapIcon size={18} />
          <span>Pastos & Mapa</span>
        </NavLink>

        <NavLink to="/rebanho" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <Users size={18} />
          <span>Rebanho</span>
        </NavLink>

        {(profile?.role === 'admin' || profile?.role === 'supplementer') && (
          <NavLink to="/distribuicao" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Truck size={18} />
            <span>Distribuição</span>
          </NavLink>
        )}

        <NavLink to="/suplementos" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <Package size={18} />
          <span>Suplementos</span>
        </NavLink>

        {profile?.role === 'admin' && (
          <NavLink to="/usuarios" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <TeamIcon size={18} />
            <span>Equipe</span>
          </NavLink>
        )}
      </nav>

      <div style={{ marginTop: 'auto', paddingTop: '24px' }}>
        <div style={{ 
          padding: '16px', 
          marginBottom: '16px', 
          background: 'var(--bg-beige-light)',
          borderRadius: '12px',
          border: '1px solid var(--glass-border)'
        }}>
          <p style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--primary-dark)', marginBottom: '2px' }}>{profile?.full_name}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
             <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--primary-neon)' }}></div>
             <p style={{ fontSize: '0.7rem', color: 'var(--support-green)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{profile?.role}</p>
          </div>
        </div>
        
        <button onClick={handleLogout} className="nav-link" style={{ 
          background: 'none', 
          border: 'none', 
          width: '100%', 
          cursor: 'pointer',
          color: '#e74c3c'
        }}>
          <LogOut size={18} />
          <span>Sair do Sistema</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
