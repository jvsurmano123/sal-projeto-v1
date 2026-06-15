import React from 'react';
import { NavLink } from 'react-router-dom';
import { Map, MapPin, LandPlot, Upload } from 'lucide-react';

const links: { to: string; label: string; icon: React.ElementType; end?: boolean }[] = [
  { to: '/pastos',             label: 'Mapa',      icon: Map,       end: true },
  { to: '/pastos/retiros',     label: 'Retiros',   icon: MapPin },
  { to: '/pastos/cadastro',    label: 'Cadastro',  icon: LandPlot },
  { to: '/pastos/importacao',  label: 'Importar',  icon: Upload },
];

const PasturesSubNav: React.FC = () => {
  return (
    <>
      {/* Mobile: fixed at top; Desktop: static in flow */}
      <nav className="fixed top-12 left-0 right-0 z-30 md:static grid grid-cols-4 border-b border-border bg-background"
        aria-label="Seções de pastos">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition-all duration-150 ${
                isActive
                  ? 'bg-signal/5 text-signal border-b-2 border-signal'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/30 border-b-2 border-transparent'
              }`
            }
          >
            <Icon size={18} strokeWidth={2} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      {/* Spacer — only on mobile (hidden on desktop) */}
      <div className="h-[52px] md:hidden" aria-hidden="true" />
    </>
  );
};

export default PasturesSubNav;
