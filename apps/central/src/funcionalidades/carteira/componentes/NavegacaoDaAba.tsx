import { Link } from 'react-router';
import type { AbaDoNucleo, GrupoDoCliente } from '../abasDoCliente.ts';
import { enderecoDaFazenda } from '../caminhos.ts';

function classesDoLink(situacao: 'ativa' | 'inativa') {
  const base = 'flex min-h-11 shrink-0 items-center px-3 text-sm leading-[18px] lg:min-h-10';
  return situacao === 'ativa'
    ? `${base} border-b-2 border-primary font-semibold text-foreground`
    : `${base} border-b-2 border-transparent text-muted-foreground hover:bg-secondary`;
}

export function NavegacaoDaAba(props: {
  readonly fazendaId: string;
  readonly grupo: GrupoDoCliente;
  readonly ativa: AbaDoNucleo;
}) {
  return (
    <nav aria-label={`Telas de ${props.grupo.rotulo}`} className="px-4 pt-4 lg:px-12">
      <ul className="flex overflow-x-auto border-b border-border">
        {props.grupo.telas.map((tela) => (
          <li key={tela.id} className="shrink-0">
            <Link
              to={enderecoDaFazenda(props.fazendaId, tela.id)}
              aria-current={tela.id === props.ativa ? 'page' : undefined}
              className={classesDoLink(tela.id === props.ativa ? 'ativa' : 'inativa')}
            >
              {tela.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
