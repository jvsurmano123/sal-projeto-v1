import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Map as MapIcon, 
  Users, 
  Tractor, 
  Archive,
  Package,
  CircleUser,
  RefreshCw
} from 'lucide-react';
import type { Profile } from '../types';
import { getPendingCount } from '../lib/offlineSync';

interface BottomNavProps {
  profile: Profile | null;
}

const BottomNav: React.FC<BottomNavProps> = ({ profile }) => {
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

  const menuItems = [
    { to: '/',             icon: LayoutDashboard, label: 'Início' },
    { to: '/pastos',       icon: MapIcon,         label: 'Pastos' },
    { to: '/rebanho',      icon: Users,           label: 'Gado' },
    { to: '/campo',        icon: Tractor,         label: 'Campo' },
    { to: '/historico',    icon: Archive,         label: 'Histórico', badge: pendingCount > 0 ? pendingCount : null },
    { to: '/suplementos',  icon: Package,         label: 'Produtos' },
    { to: '/usuarios',     icon: CircleUser,      label: 'Equipe',   roles: ['admin'] },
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
    </nav>
  );
};

export default BottomNav;
