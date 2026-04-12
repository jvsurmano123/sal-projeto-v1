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
  History
} from 'lucide-react';
import type { Profile } from '../types';
import { getPendingCount } from '../lib/offlineSync';
import { supabase } from '../lib/supabase';
import { useTheme } from '../hooks/useTheme';

interface BottomNavProps {
  profile: Profile | null;
}

const BottomNav: React.FC<BottomNavProps> = ({ profile }) => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [pendingCount, setPendingCount] = React.useState(0);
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

    update();
    window.addEventListener('sync-status-change', handleStatusChange);
    window.addEventListener('sync-completed', update);
    return () => {
      window.removeEventListener('sync-status-change', handleStatusChange);
      window.removeEventListener('sync-completed', update);
    };
  }, []);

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
    { to: '/campo',        icon: Tractor,         label: 'Campo',     roles: ['admin', 'controller', 'foreman', 'cowboy', 'supplementer'] },
    { to: '/historico',    icon: Archive,         label: 'Histórico', roles: ['admin', 'controller'], badge: pendingCount > 0 ? pendingCount : null },
    { to: '/transferencias', icon: History,       label: 'Transf.',   roles: ['admin', 'controller', 'foreman'] },
    { to: '/suplementos',  icon: Package,         label: 'Produtos',  roles: ['admin', 'controller'] },
    { to: '/usuarios',     icon: CircleUser,      label: 'Equipe',    roles: ['admin'] },
  ];

  return (
    <nav className="bottom-nav">
      {menuItems.map((item) => {
        if (item.roles && profile && !item.roles.includes(profile.role)) return null;
        return (
          <NavLink 
            key={item.to}
            to={item.to} 
            end={item.to === '/'}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {isSyncing && item.to === '/historico' ? (
                <RefreshCw size={20} className="spin" />
              ) : (
                <item.icon size={20} />
              )}
              {item.badge && (
                <span style={{ 
                  position: 'absolute',
                  top: '-5px',
                  right: '-8px',
                  background: 'var(--accent-brown)',
                  color: 'white',
                  fontSize: '10px',
                  fontWeight: 900,
                  padding: '1px 5px',
                  borderRadius: '10px',
                  border: '2px solid var(--sidebar-bg)',
                  minWidth: '18px',
                  textAlign: 'center'
                }}>
                  {item.badge}
                </span>
              )}
            </div>
            <span>{item.label}</span>
          </NavLink>
        );
      })}

      <button
        onClick={toggleTheme}
        className="nav-item"
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          color: 'var(--text-secondary)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '4px',
          padding: '8px 12px',
          transition: 'all 0.2s ease'
        }}
      >
        {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        <span>Tema</span>
      </button>
      
      <button
        onClick={handleLogout}
        className="nav-item"
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          color: '#d05050',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '4px',
          padding: '8px 12px',
          transition: 'all 0.2s ease'
        }}
      >
        <LogOut size={20} />
        <span>Sair</span>
      </button>
    </nav>
  );
};

export default BottomNav;