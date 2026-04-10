import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Map as MapIcon, 
  Users, 
  Tractor, 
  Archive,
  Truck,
  Package,
  CircleUser
} from 'lucide-react';
import type { Profile } from '../types';

interface BottomNavProps {
  profile: Profile | null;
}

const BottomNav: React.FC<BottomNavProps> = ({ profile }) => {
  const menuItems = [
    { to: '/',             icon: LayoutDashboard, label: 'Início' },
    { to: '/pastos',       icon: MapIcon,         label: 'Pastos' },
    { to: '/rebanho',      icon: Users,           label: 'Gado' },
    { to: '/distribuicao', icon: Truck,           label: 'Sal',      roles: ['admin', 'supplementer'] },
    { to: '/campo',        icon: Tractor,         label: 'Campo' },
    { to: '/historico',    icon: Archive,         label: 'Histórico' },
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
            <item.icon size={20} />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
};

export default BottomNav;
