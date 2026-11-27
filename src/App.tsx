import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import type { Profile } from './types';
import { AppLayout } from './features/layout';

// Pages
import Login from './pages/Login';
import Signup from './pages/Signup';
// Pages - Core (Eagerly Loaded for Offline Reliability)
import Dashboard from './pages/Dashboard';
import Pastures from './pages/Pastures';
import PasturesLayout from './pages/PasturesLayout';
import PastureRetirosPage from './pages/PastureRetirosPage';
import PastureCadastroPage from './pages/PastureCadastroPage';
import { FieldModePage } from './features/field';
import ProntoParaCampoPage from './features/field/components/ProntoParaCampoPage';
import TransferPage from './pages/TransferPage';

// Pages - Management & History (Lazy Loaded)
const Supplements         = React.lazy(() => import('./pages/Supplements'));
const Users               = React.lazy(() => import('./pages/Users'));
const TransferHistory   = React.lazy(() => import('./pages/TransferHistory'));
const ApprovalsPage     = React.lazy(() => import('./pages/ApprovalsPage'));
const Confinement        = React.lazy(() => import('./pages/Confinement'));
const Replacement        = React.lazy(() => import('./pages/Replacement'));

// Rotas pesadas (issue #8): carregam só ao abrir a tela. Os chunks entram no precache do
// service worker, então continuam abrindo offline. Imports diretos do componente (não do
// barrel `features/*/index.ts`), que arrastaria a página de volta para o bundle inicial.
const PastureImportacaoPage = React.lazy(() => import('./pages/PastureImportacaoPage'));
const HerdPage = React.lazy(() =>
  import('./features/herd/components/HerdPage').then((m) => ({ default: m.HerdPage })),
);
const ReportsPage = React.lazy(() =>
  import('./features/reports/components/ReportsPage').then((m) => ({ default: m.ReportsPage })),
);
const SettingsPage = React.lazy(() =>
  import('./features/settings/components/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const PlanoTaticoPage = React.lazy(() =>
  import('./features/plano-tatico/components/PlanoTaticoPage').then((m) => ({ default: m.PlanoTaticoPage })),
);
const PastureAnalyticsPage = React.lazy(() =>
  import('./features/dashboard/components/PastureAnalyticsPage').then((m) => ({
    default: m.PastureAnalyticsPage,
  })),
);

// Pages - Dev (só no `vite dev`; no build de produção a rota e o chunk nem existem)
const DevComponents = import.meta.env.DEV
  ? React.lazy(() => import('./pages/DevComponents'))
  : null;

import { checkConnectivity } from './utils/offline';
import { ligarOutbox } from './lib/outbox/ligar';
import { definirIdentidadeOutbox } from './lib/outbox';
import { PendenciasPage } from './features/pendencias';
import { isOfflineReady } from './utils/offline-ready';
import { usePacoteDeCampoAutomatico } from './hooks/usePacoteDeCampo';
import { escopoDoPerfil } from './hooks/useBancoLocal';
import { toast } from 'sonner';
import { Toaster } from 'sonner';
import { AvisoArmazenamento } from './components/AvisoArmazenamento';
import { AvisoServiceWorker } from './components/AvisoServiceWorker';
import PWAUpdateToast from './components/PWAUpdateToast';
import { startAutoCleanup, startQuotaMonitor } from './lib/CacheEngine';
import { ThemeProvider } from './contexts/ThemeContext';
import { DashboardPage } from './features/dashboard';
import { useAuth } from './features/auth/hooks/useAuth';
import { RequireRole } from './features/auth/components/RequireRole';
import { SessaoExpirada } from './features/auth/components/SessaoExpirada';
import { ConvitePage } from './features/auth/components/ConvitePage';
import { SemFazenda } from './features/auth/components/SemFazenda';
import { esquecerConvitePendente } from './features/auth/services/conviteService';

interface AppRoutesProps {
  session: unknown;
  profile: Profile | null;
  isOffline: boolean;
  onProfileUpdate: (updated: Profile) => void;
  /** Sem perfil no aparelho e sem como baixar: o guard pede conexão em vez de girar. */
  perfilIndisponivel?: boolean;
  /** Ação do botão "Tentar de novo" do guard. */
  onTentarBaixarPerfil?: () => void | Promise<void>;
  /** Ação do botão "Entrar de novo" do guard (login sem apagar dados). */
  onEntrarDeNovo?: () => void | Promise<void>;
}

/**
 * Árvore de rotas do app (sem o Router), separada para ser testada com as
 * rotas reais (ver `src/__tests__/rotasGuard.test.tsx`).
 */
export const AppRoutes: React.FC<AppRoutesProps> = ({
  session,
  profile,
  isOffline: isGlobalOffline,
  onProfileUpdate: handleProfileUpdate,
  perfilIndisponivel = false,
  onTentarBaixarPerfil,
  onEntrarDeNovo,
}) => {
  // Logado, perfil carregado e sem fazenda: só a tela "Criar fazenda / Tenho um convite".
  const semFazenda = !!session && !!profile && !profile.farm_id;

  return (
    <Routes>
      {/* Rota de desenvolvimento — só existe no `vite dev` */}
      {DevComponents && (
        <Route path="/dev/components" element={
          <React.Suspense fallback={<div>Carregando...</div>}>
            <DevComponents />
          </React.Suspense>
        } />
      )}

      {session && semFazenda && profile ? (
        <>
          <Route path="/convite/:token" element={<ConvitePage logado profile={profile} />} />
          <Route path="*" element={<SemFazenda profile={profile} />} />
        </>
      ) : session ? (
        <>
          <Route path="/convite/:token" element={<ConvitePage logado profile={profile} />} />
          <Route element={<AppLayout profile={profile} isOffline={isGlobalOffline} />}>
            {/* Guard central: papéis por rota em features/auth/permissoes.ts (PAPEIS_POR_ROTA) */}
            <Route element={<RequireRole profile={profile} perfilIndisponivel={perfilIndisponivel} onTentarDeNovo={onTentarBaixarPerfil} onEntrarDeNovo={onEntrarDeNovo} />}>
              <Route path="/" element={<Dashboard profile={profile} />} />
              <Route path="/dashboard" element={<DashboardPage profile={profile} />} />
              <Route path="/pastagens-analytics" element={<PastureAnalyticsPage profile={profile} />} />
              <Route path="/pastos" element={<PasturesLayout />}>
                <Route index element={<Pastures profile={profile} />} />
                <Route path="retiros" element={<PastureRetirosPage profile={profile} />} />
                <Route path="cadastro" element={<PastureCadastroPage profile={profile} />} />
                <Route path="importacao" element={<PastureImportacaoPage profile={profile} />} />
              </Route>
              <Route path="/rebanho" element={<HerdPage profile={profile} />} />
              <Route path="/campo" element={<FieldModePage profile={profile} />} />
              <Route path="/pronto-para-o-campo" element={<ProntoParaCampoPage profile={profile} />} />
              <Route path="/historico" element={<ReportsPage profile={profile} />} />
              <Route path="/confinamento" element={<Confinement profile={profile} />} />
              <Route path="/reposicao" element={<Replacement profile={profile} />} />
              <Route path="/plano-tatico" element={<PlanoTaticoPage profile={profile} />} />
              <Route path="/suplementos" element={<Supplements profile={profile} />} />
              <Route path="/suplementos/fabricacao" element={<Supplements profile={profile} />} />
              <Route path="/suplementos/estoque" element={<Supplements profile={profile} />} />
              <Route path="/usuarios" element={<Users profile={profile} />} />
              <Route path="/transferencia" element={<TransferPage profile={profile} />} />
              <Route path="/transferencias" element={<TransferHistory profile={profile} />} />
              <Route path="/aprovacoes" element={<ApprovalsPage profile={profile} />} />
              <Route path="/pendencias" element={<PendenciasPage />} />
              <Route path="/configuracoes" element={<SettingsPage profile={profile} onProfileUpdate={handleProfileUpdate} />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </>
      ) : (
        <>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/convite/:token" element={<ConvitePage logado={false} profile={null} />} />
          <Route path="*" element={<Navigate to="/login" />} />
        </>
      )}
    </Routes>
  );
};

const AppContent: React.FC = () => {
  const {
    session,
    profile,
    loading: authLoading,
    perfilIndisponivel,
    sessaoExpirada,
    fetchProfile,
    tentarBaixarPerfil,
    entrarDeNovo,
  } = useAuth();
  const [isGlobalOffline, setIsGlobalOffline] = useState(!navigator.onLine);
  const [offlineReadyShown, setOfflineReadyShown] = useState(false);

  // Banco local: baixa o pacote de campo no login, ao voltar a internet e ao
  // voltar ao app com pacote velho; migra o cache antigo na primeira abertura.
  usePacoteDeCampoAutomatico(profile);

  // Conectividade real com verificação ativa a cada 30s
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;

    const check = async () => {
      const online = await checkConnectivity();
      setIsGlobalOffline(!online);
    };

    // Verificação inicial imediata
    check();

    // Polling a cada 30 segundos
    interval = setInterval(check, 30000);

    // Eventos de navegador como gatilhos imediatos
    const handleOnline = () => check();
    const handleOffline = () => setIsGlobalOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      clearInterval(interval);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // O perfil completo (com `retiro_ids` do capataz) é baixado pelo useAuth e
  // guardado sem expiração no usuário local (features/auth/usuarioLocal.ts).

  useEffect(() => {
    if (profile && !offlineReadyShown) {
      const timer = setTimeout(async () => {
        try {
          const status = await isOfflineReady(escopoDoPerfil(profile));
          if (status.ready) {
            setOfflineReadyShown(true);
            toast.success('Dados sincronizados! App pronto para uso offline.', {
              description: `${status.cachedKeys} conjuntos de dados em cache.`,
              duration: 5000,
            });
          }
        } catch { /* silent */ }
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [profile, offlineReadyShown]);

  useEffect(() => {
    const stopCleanup = startAutoCleanup();
    const stopQuotaMonitor = startQuotaMonitor();

    // Os dados do campo chegam pelo pacote de campo (usePacoteDeCampoAutomatico)
    // e os lançamentos sobem pela outbox (ligarOutbox), que espera a sessão.

    return () => {
      stopCleanup();
      stopQuotaMonitor();
    };
  }, []);

  // Outbox única de escrita: recupera envios interrompidos, migra as filas
  // antigas e envia em ordem (online, app visível, a cada 60 s).
  useEffect(() => ligarOutbox(), []);

  // Quem lança: completa fazenda/usuário dos lançamentos para o efeito
  // otimista cair no escopo certo do banco local.
  const usuarioId = profile?.id;
  const fazendaId = profile?.farm_id ?? undefined;
  useEffect(() => {
    definirIdentidadeOutbox(usuarioId ? { usuarioId, farmId: fazendaId } : null);
  }, [usuarioId, fazendaId]);

  // Já dentro de uma fazenda: um convite guardado (ex.: usado no cadastro) não serve mais.
  useEffect(() => {
    if (profile?.farm_id) esquecerConvitePendente();
  }, [profile?.farm_id]);

  const handleProfileUpdate = (updated: Profile) => {
    fetchProfile(session?.user?.id || updated.id);
  };

  if (authLoading) {
    return (
      <div style={{
        display: 'flex', justifyContent: 'center', alignItems: 'center',
        height: '100vh', background: 'var(--background)',
        color: 'var(--foreground)', fontFamily: 'var(--font-display)', fontSize: '1rem', fontWeight: 600,
        gap: '12px'
      }}>
        <div className="reveal">Carregando Máxima...</div>
      </div>
    );
  }

  // Mais de 7 dias sem confirmar com o servidor: nada das telas até revalidar (#20).
  if (sessaoExpirada) return <SessaoExpirada onTentarDeNovo={tentarBaixarPerfil} />;

  return (
    <BrowserRouter>
      <AppRoutes
        session={session}
        profile={profile}
        isOffline={isGlobalOffline}
        onProfileUpdate={handleProfileUpdate}
        perfilIndisponivel={perfilIndisponivel}
        onTentarBaixarPerfil={tentarBaixarPerfil}
        onEntrarDeNovo={entrarDeNovo}
      />
    </BrowserRouter>
  );
};

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AppContent />
      <AvisoArmazenamento />
      <AvisoServiceWorker />
      {/* Fora do layout logado: o aviso de versão nova aparece também na tela de login. */}
      <PWAUpdateToast />
      <Toaster
        richColors
        closeButton
        position="bottom-center"
        toastOptions={{
          style: { fontFamily: 'var(--font-body)' },
        }}
      />
    </ThemeProvider>
  );
};

export default App;
