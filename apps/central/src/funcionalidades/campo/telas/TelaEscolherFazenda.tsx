import { Tractor } from 'lucide-react';
import { Link, Navigate } from 'react-router';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { usePerfilDoCampo } from './PortaoDoCampo.tsx';

export function TelaEscolherFazenda() {
  const { fazendas } = usePerfilDoCampo();
  const [unica] = fazendas;
  if (fazendas.length === 1 && unica !== undefined) return <Navigate replace to={`/campo/${unica.id}`} />;
  return (
    <main className="flex min-h-dvh flex-col gap-4 bg-background p-4 font-body text-foreground">
      <h1 className="font-display text-titulo-2 font-semibold">Em qual fazenda vai lançar?</h1>
      {fazendas.length === 0 ? (
        <EstadoDoCampo icone={Tractor} titulo="Nenhuma fazenda">
          Seu usuário não está ligado a nenhuma fazenda. Peça ao gerente para liberar o acesso.
        </EstadoDoCampo>
      ) : (
        <ul className="flex flex-col gap-2">
          {fazendas.map(({ id, nome }) => (
            <li key={id}>
              <Link
                to={`/campo/${id}`}
                className="flex min-h-14 items-center border-2 border-foreground bg-card px-4 text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary"
              >
                {nome}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
