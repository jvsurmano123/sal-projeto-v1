import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Profile } from '@/types';
import { papeisDaRota, type Papel } from '../permissoes';

interface RequireRoleProps {
  profile: Profile | null;
  /** Papéis aceitos. Se omitido, usa a tabela `PAPEIS_POR_ROTA` pela URL atual. */
  roles?: readonly Papel[];
  /** Conteúdo protegido. Se omitido, renderiza o `<Outlet />` (uso como rota de layout). */
  children?: React.ReactNode;
}

/**
 * Guard central de rotas por papel.
 *
 * - Sem perfil carregado: mostra "Carregando perfil...".
 * - Papel sem acesso: mostra "Acesso restrito" com link para o início.
 * - Papel com acesso: renderiza a página.
 */
export const RequireRole: React.FC<RequireRoleProps> = ({ profile, roles, children }) => {
  const { pathname } = useLocation();

  if (!profile) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] gap-3 text-muted-foreground" role="status">
        <Loader2 size={20} className="animate-spin" />
        <span className="font-semibold">Carregando perfil...</span>
      </div>
    );
  }

  const permitidos = roles ?? papeisDaRota(pathname);
  if (!permitidos.includes(profile.role)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4" role="alert">
        <ShieldAlert size={40} className="text-destructive" />
        <h1 className="text-xl font-bold text-foreground">Acesso restrito</h1>
        <p className="text-muted-foreground max-w-sm">
          Seu cargo não tem acesso a esta página. Se precisar, fale com o administrador da fazenda.
        </p>
        <Button asChild className="rounded-none">
          <Link to="/">Voltar ao início</Link>
        </Button>
      </div>
    );
  }

  return <>{children ?? <Outlet />}</>;
};
