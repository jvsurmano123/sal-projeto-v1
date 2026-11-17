import React, { useState, useEffect } from 'react';
import { DashboardPage } from '@/features/dashboard';
import { MobileHome } from '@/components/MobileHome';
import { podeAcessar } from '@/features/auth/permissoes';
import type { Profile } from '@/types';

interface DashboardProps {
  profile: Profile | null;
}

/**
 * Início (`/`).
 *
 * - Mobile: grade de módulos (botões grandes).
 * - Desktop: Dashboard com gráficos, para quem tem acesso a ele; os demais
 *   cargos veem a mesma grade de módulos.
 *
 * Quem ainda não tem fazenda nem chega aqui: o App mostra a tela
 * "Criar fazenda / Tenho um convite".
 */
const Dashboard: React.FC<DashboardProps> = ({ profile }) => {
  // Hooks sempre no topo, antes de qualquer return.
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' && window.innerWidth < 768
  );

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  if (isMobile || !podeAcessar('/dashboard', profile?.role)) {
    return <MobileHome profile={profile} />;
  }

  return <DashboardPage profile={profile} />;
};

export default Dashboard;
