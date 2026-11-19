import React, { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert, Loader2, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Profile } from '@/types';
import { papeisDaRota, type Papel } from '../permissoes';

interface RequireRoleProps {
  profile: Profile | null;
  /** Papéis aceitos. Se omitido, usa a tabela `PAPEIS_POR_ROTA` pela URL atual. */
  roles?: readonly Papel[];
  /**
   * `true` quando o perfil não está no aparelho e não deu para baixar
   * (sem internet). Troca o "Carregando perfil..." por um aviso com "Tentar de novo".
   */
  perfilIndisponivel?: boolean;
  /** Ação do botão "Tentar de novo". Se omitida, recarrega a página. */
  onTentarDeNovo?: () => void | Promise<void>;
  /** Ação do botão "Entrar de novo" (login sem apagar dados). Sem ela, o botão não aparece. */
  onEntrarDeNovo?: () => void | Promise<void>;
  /** Conteúdo protegido. Se omitido, renderiza o `<Outlet />` (uso como rota de layout). */
  children?: React.ReactNode;
}

const PerfilIndisponivel: React.FC<{
  onTentarDeNovo?: () => void | Promise<void>;
  onEntrarDeNovo?: () => void | Promise<void>;
}> = ({ onTentarDeNovo, onEntrarDeNovo }) => {
  const [tentando, setTentando] = useState(false);

  const tentar = async () => {
    if (!onTentarDeNovo) {
      window.location.reload();
      return;
    }
    setTentando(true);
    try {
      await onTentarDeNovo();
    } finally {
      setTentando(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4" role="alert">
      <WifiOff size={40} className="text-muted-foreground" aria-hidden="true" />
      <h1 className="text-xl font-bold text-foreground">Perfil não baixado</h1>
      <p className="text-muted-foreground max-w-sm">
        Seu perfil ainda não foi baixado neste aparelho. Conecte-se à internet uma vez para continuar.
      </p>
      <Button className="rounded-none" onClick={tentar} disabled={tentando}>
        {tentando && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
        {tentando ? 'Tentando...' : 'Tentar de novo'}
      </Button>
      {onEntrarDeNovo && (
        <Button variant="outline" className="rounded-none" onClick={() => void onEntrarDeNovo()}>
          Entrar de novo
        </Button>
      )}
      {onEntrarDeNovo && (
        <p className="text-sm text-muted-foreground max-w-sm">
          Entrar de novo não apaga nada: seus lançamentos ainda não enviados continuam no aparelho.
        </p>
      )}
    </div>
  );
};

/**
 * Guard central de rotas por papel.
 *
 * - Sem perfil e sem como baixar (`perfilIndisponivel`): aviso com "Tentar de novo" e "Entrar de novo".
 * - Sem perfil carregado (ainda baixando): mostra "Carregando perfil...".
 * - Papel sem acesso: mostra "Acesso restrito" com link para o início.
 * - Papel com acesso: renderiza a página.
 */
export const RequireRole: React.FC<RequireRoleProps> = ({
  profile,
  roles,
  perfilIndisponivel = false,
  onTentarDeNovo,
  onEntrarDeNovo,
  children,
}) => {
  const { pathname } = useLocation();

  if (!profile && perfilIndisponivel) {
    return <PerfilIndisponivel onTentarDeNovo={onTentarDeNovo} onEntrarDeNovo={onEntrarDeNovo} />;
  }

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
