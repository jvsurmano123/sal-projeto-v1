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
import PastureImportacaoPage from './pages/PastureImportacaoPage';
import { FieldModePage } from './features/field';
import TransferPage from './pages/TransferPage';

// Pages - Management & History (Lazy Loaded)
const Supplements         = React.lazy(() => import('./pages/Supplements'));
const Users               = React.lazy(() => import('./pages/Users'));
const TransferHistory   = React.lazy(() => import('./pages/TransferHistory'));
const ApprovalsPage     = React.lazy(() => import('./pages/ApprovalsPage'));
const Confinement        = React.lazy(() => import('./pages/Confinement'));
const Replacement        = React.lazy(() => import('./pages/Replacement'));

// Pages - Dev (só no `vite dev`; no build de produção a rota e o chunk nem existem)
const DevComponents = import.meta.env.DEV
  ? React.lazy(() => import('./pages/DevComponents'))
  : null;

import { checkConnectivity } from './utils/offline';
import { confinementSync } from './features/confinement/services/confinementSync';
import { replacementSync } from './features/replacement/services/replacementSync';
import { batchSync } from './features/supplements/services/batchSync';
import { supplementsService } from './features/supplements/services/supplementsService';
import { herdService } from './features/herd/services/herdService';
import { birthService } from './features/herd/services/birthService';
import { SyncEngine } from './lib/SyncEngine';
import { distributionSync } from './services/DistributionSync';
import { transferSync } from './services/TransferSync';
import { mortalitySync } from './features/mortality/services/mortalitySync';
import { isOfflineReady } from './utils/offline-ready';
import { preCacheAllData } from './lib/preCache';
import { getHerdContextKey } from './lib/offlineContext';
import { toast } from 'sonner';
import { Toaster } from 'sonner';
import { startAutoCleanup, startQuotaMonitor, getCachedData, cacheOfflineData } from './lib/CacheEngine';
import { ThemeProvider } from './contexts/ThemeContext';
import { PastoService } from './services/pastoService';
import { HerdPage } from './features/herd';
import { ReportsPage } from './features/reports';
import { SettingsPage } from './features/settings';
import { DashboardPage } from './features/dashboard';
import { PastureAnalyticsPage } from './features/dashboard/components/PastureAnalyticsPage';
import { useAuth } from './features/auth/hooks/useAuth';
import { RequireRole } from './features/auth/components/RequireRole';
import { ConvitePage } from './features/auth/components/ConvitePage';
import { SemFazenda } from './features/auth/components/SemFazenda';

// Sincroniza a fila offline genérica (localStorage) de lotes, suplementos e nascimentos.
const syncOfflineQueues = () => {
  Promise.allSettled([
    herdService.syncOfflineQueue(),
    supplementsService.syncOfflineQueue(),
    birthService.syncOfflineQueue(),
  ]).then((results) => {
    const hasSynced = results.some(
      (r) => r.status === 'fulfilled' && r.value.synced > 0,
    );
    if (hasSynced) {
      // Avisa os hooks useOfflineData para re-buscar os dados recém-sincronizados.
      window.dispatchEvent(new CustomEvent('app:data-synced'));
    }
  });
};

const AppContent: React.FC = () => {
  const { session, profile, loading: authLoading, fetchProfile } = useAuth();
  const [isGlobalOffline, setIsGlobalOffline] = useState(!navigator.onLine);
  const [offlineReadyShown, setOfflineReadyShown] = useState(false);
  const [needsRichProfile, setNeedsRichProfile] = useState(false);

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

  useEffect(() => {
    if (session && !needsRichProfile && !authLoading) {
      setNeedsRichProfile(true);
      // Tenta buscar profile enriquecido (com retiro_capatazes)
      if (navigator.onLine) {
        const CACHE_KEY = 'profile';
        getCachedData<any>(CACHE_KEY).then(cached => {
          if (cached?.data?.retiro_ids) {
            // Já tem dados enriquecidos no cache
            return;
          }
        }).catch(() => {});

        // Busca dados enriquecidos do Supabase
      const tryRichProfile = async () => {
        try {
          const { supabase } = await import('./lib/supabase');
          const { data } = await supabase
            .from('profiles')
            .select('*, farms(name), retiro_capatazes(retiro_id)')
            .eq('id', session.user.id)
            .single();
          if (data) {
            const profileData = {
              ...data,
              retiro_ids: (data.retiro_capatazes as any[])?.map((rc: any) => rc.retiro_id) || [],
            } as Profile;
            fetchProfile(session.user.id);
            await cacheOfflineData('profile', { data: profileData, cachedAt: Date.now() });
          }
        } catch {
          // Offline ou erro — silencioso
        }
      };
      tryRichProfile();
      }
    }
  }, [session, authLoading, needsRichProfile, fetchProfile]);

  useEffect(() => {
    if (profile && !offlineReadyShown) {
      const timer = setTimeout(async () => {
        try {
          const status = await isOfflineReady();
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
    const handleOnline = () => {
      distributionSync.processQueue();
      transferSync.processQueue();
      mortalitySync.processQueue();
      confinementSync.processQueue();
      replacementSync.processQueue();
      batchSync.syncPendingBatches();
      syncOfflineQueues();
    };
    window.addEventListener('online', handleOnline);

    SyncEngine.setupGlobalListeners(distributionSync, transferSync);
    const stopCleanup = startAutoCleanup();
    const stopQuotaMonitor = startQuotaMonitor();

    // Listen for background sync messages from service worker
    if ('serviceWorker' in navigator && navigator.serviceWorker) {
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data?.type === 'BACKGROUND_SYNC_TRIGGER') {
          if (navigator.onLine) {
            distributionSync.processQueue();
            transferSync.processQueue();
            mortalitySync.processQueue();
            confinementSync.processQueue();
            replacementSync.processQueue();
            batchSync.syncPendingBatches();
            syncOfflineQueues();
          }
        }
      });
    }

    // Sincronização e pré-cache quando estiver online
    if (navigator.onLine && profile?.farm_id) {
      distributionSync.processQueue();
      transferSync.processQueue();
      mortalitySync.processQueue();
      confinementSync.processQueue();
      replacementSync.processQueue();
      batchSync.syncPendingBatches();
      syncOfflineQueues();
      preCacheAllData(profile.farm_id, getHerdContextKey(profile)).catch(console.error);
      PastoService.listarDisponiveis(profile.farm_id).catch(err =>
        console.warn('Erro ao pré-carregar cache de pastos:', err)
      );
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      stopCleanup();
      stopQuotaMonitor();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // Logado, perfil carregado e sem fazenda: só a tela "Criar fazenda / Tenho um convite".
  const semFazenda = !!session && !!profile && !profile.farm_id;

  return (
    <BrowserRouter>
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
                <Route element={<RequireRole profile={profile} />}>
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
                  <Route path="/historico" element={<ReportsPage profile={profile} />} />
                  <Route path="/confinamento" element={<Confinement profile={profile} />} />
                  <Route path="/reposicao" element={<Replacement profile={profile} />} />
                  <Route path="/suplementos" element={<Supplements profile={profile} />} />
                  <Route path="/suplementos/fabricacao" element={<Supplements profile={profile} />} />
                  <Route path="/suplementos/estoque" element={<Supplements profile={profile} />} />
                  <Route path="/usuarios" element={<Users profile={profile} />} />
                  <Route path="/transferencia" element={<TransferPage profile={profile} />} />
                  <Route path="/transferencias" element={<TransferHistory profile={profile} />} />
                  <Route path="/aprovacoes" element={<ApprovalsPage profile={profile} />} />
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
      </BrowserRouter>
  );
};

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AppContent />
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
