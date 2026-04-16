import React from 'react';
import { NavLink } from 'react-router-dom';
import { Map, MapPin, LandPlot, Upload } from 'lucide-react';

const links: { to: string; label: string; icon: React.ElementType; end?: boolean }[] = [
  { to: '/pastos', label: 'Mapa e listagem', icon: Map, end: true },
  { to: '/pastos/retiros', label: 'Retiros', icon: MapPin },
  { to: '/pastos/cadastro', label: 'Cadastro de pastos', icon: LandPlot },
  { to: '/pastos/importacao', label: 'Importação', icon: Upload },
];

const PasturesSubNav: React.FC = () => {
  return (
    <nav className="pastures-subnav" aria-label="Seções de pastos e cartografia">
      <ul className="pastures-subnav__list">
        {links.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                ['pastures-subnav__link', isActive ? 'pastures-subnav__link--active' : '']
                  .filter(Boolean)
                  .join(' ')
              }
            >
              <Icon size={18} strokeWidth={2.2} aria-hidden />
              <span>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default PasturesSubNav;
