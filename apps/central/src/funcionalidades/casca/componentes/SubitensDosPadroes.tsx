import { NavLink } from 'react-router';

export type SubitemDoMenu = { readonly para: string; readonly rotulo: string };

const BASE =
  'flex h-[30px] shrink-0 items-center text-[13px] leading-[18px] text-foreground focus-visible:-outline-offset-2';

export function SubitensDosPadroes({ subitens }: { readonly subitens: ReadonlyArray<SubitemDoMenu> }) {
  return (
    <ul aria-label="Padrões Máxima" className="flex flex-col pt-0.5 pb-1 pl-11">
      {subitens.map((subitem) => (
        <li key={subitem.para} className="flex flex-col">
          <NavLink
            end
            to={subitem.para}
            className={({ isActive }) =>
              isActive
                ? `${BASE} -ml-3 border-l-3 border-primary bg-card pl-[9px] font-semibold`
                : `${BASE} hover:bg-card`
            }
          >
            {subitem.rotulo}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
