import { NavLink } from 'react-router';
import { CAMINHOS_DA_MAXIMA } from '../../casca';

const ABAS = [
  { para: CAMINHOS_DA_MAXIMA.equipe, rotulo: 'Equipe' },
  { para: CAMINHOS_DA_MAXIMA.pessoasDaEquipe, rotulo: 'Pessoas da equipe' },
  { para: CAMINHOS_DA_MAXIMA.carteiraDaRegiao, rotulo: 'Carteira da região' },
  { para: CAMINHOS_DA_MAXIMA.nucleoDaRegiao, rotulo: 'Previsão de núcleo' },
];

export function AbasDaHome() {
  return (
    <nav aria-label="Visões da gestão" className="flex overflow-x-auto border-b border-border">
      {ABAS.map(({ para, rotulo }) => (
        <NavLink
          key={para}
          to={para}
          className={({ isActive }) =>
            `shrink-0 border-b-2 px-3.5 py-2.5 text-sm ${isActive ? 'border-primary font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:bg-secondary'}`
          }
        >
          {rotulo}
        </NavLink>
      ))}
    </nav>
  );
}
