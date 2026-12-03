import type { PerfilDoCampo } from '@central/aplicacao';
import { CloudOff, LoaderCircle, ServerCrash } from 'lucide-react';
import { createContext, use } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { useAberturaDoCampo } from '../dados/useAberturaDoCampo.ts';

const ContextoDoPerfil = createContext<PerfilDoCampo | null>(null);

export function usePerfilDoCampo(): PerfilDoCampo {
  const perfil = use(ContextoDoPerfil);
  if (perfil === null) throw new Error('usePerfilDoCampo precisa estar dentro do PortaoDoCampo.');
  return perfil;
}

function Moldura({ children }: { readonly children: React.ReactNode }) {
  return <main className="flex min-h-dvh flex-col gap-4 bg-background p-4 font-body text-foreground">{children}</main>;
}

export function PortaoDoCampo() {
  const { leitura, tentarDeNovo } = useAberturaDoCampo();
  const local = useLocation();
  switch (leitura.tipo) {
    case 'abrindo':
      return (
        <Moldura>
          <p role="status" className="flex items-center gap-2 text-base">
            <LoaderCircle aria-hidden="true" size={20} className="motion-safe:animate-spin" />
            Abrindo o campo…
          </p>
        </Moldura>
      );
    case 'pronto':
      return (
        <ContextoDoPerfil value={leitura.perfil}>
          <Outlet />
        </ContextoDoPerfil>
      );
    case 'sem_sessao':
      return <Navigate replace to={`/entrar?voltar=${encodeURIComponent(local.pathname)}`} />;
    case 'sem_internet_e_sem_perfil':
      return (
        <Moldura>
          <EstadoDoCampo
            icone={CloudOff}
            titulo="Precisa de sinal na primeira vez"
            acao={{ rotulo: 'Tentar de novo', aoClicar: tentarDeNovo }}
          >
            Entre uma vez com internet para guardar seus dados no aparelho. Depois o campo abre sem sinal.
          </EstadoDoCampo>
        </Moldura>
      );
    case 'falha_no_servidor':
      return (
        <Moldura>
          <EstadoDoCampo
            icone={ServerCrash}
            tom="perigo"
            titulo="Não foi possível abrir"
            acao={{ rotulo: 'Tentar de novo', aoClicar: tentarDeNovo }}
          >
            O servidor não respondeu. Nada do que está no aparelho foi perdido.
          </EstadoDoCampo>
        </Moldura>
      );
  }
}
