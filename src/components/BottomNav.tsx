import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Map, Users, Tractor, History } from 'lucide-react';

const BottomNav: React.FC = () => {
  return (
    <nav className="bottom-nav">
      <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
        <LayoutDashboard size={22} />
        <span>Início</span>
      </NavLink>
      <NavLink to="/pastos" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
        <Map size={22} />
        <span>Pastos</span>
      </NavLink>
      <NavLink to="/campo" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
        <Tractor size={22} />
        <span>Campo</span>
      </NavLink>
      <NavLink to="/rebanho" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
        <Users size={22} />
        <span>Gado</span>
      </NavLink>
      <NavLink to="/historico" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
        <History size={22} />
        <span>Histório</span>
      </NavLink>
    </nav>
  );
};

export default BottomNav;
