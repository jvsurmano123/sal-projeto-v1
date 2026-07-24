import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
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

// Pages - Dev (Lazy Loaded)
const DevComponents     = React.lazy(() => import('./pages/DevComponents'));

import { confinementSync } from './features/confinement/services/confinementSync';
import { replacementSync } from './features/replacement/services/replacementSync';
import { batchSync } from './features/supplements/services/batchSync';
import { SyncEngine } from './lib/SyncEngine';
import { distributionSync } from './services/DistributionSync';
import { transferSync } from './services/TransferSync';
import { mortalitySync } from './features/mortality/services/mortalitySync';
import { isOfflineReady } from './utils/offline-ready';
import { preCacheAllData } from './lib/preCache';
import { toast } from 'sonner';
import { Toaster } from 'sonner';
import { startAutoCleanup, startQuotaMonitor } from './lib/CacheEngine';
import { cacheOfflineData, getCachedData } from './lib/CacheEngine';
import { ThemeProvider } from './contexts/ThemeContext';
import { PastoService } from './services/pastoService';
import { HerdPage } from './features/herd';
import { ReportsPage } from './features/reports';
import { SettingsPage } from './features/settings';
import { DashboardPage } from './features/dashboard';

const AppContent: React.FC = () => {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isGlobalOffline, setIsGlobalOffline] = useState(!navigator.onLine);
  const [offlineReadyShown, setOfflineReadyShown] = useState(false);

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
      setIsGlobalOffline(false);
      distributionSync.processQueue();
      transferSync.processQueue();
      mortalitySync.processQueue();
      confinementSync.processQueue();
      replacementSync.processQueue();
      batchSync.syncPendingBatches();
    };
    const handleOffline = () => setIsGlobalOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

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
          }
        }
      });
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        fetchProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        fetchProfile(session.user.id);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    // Verificação periódica de atualizações do PWA (15 em 15 minutos)
    const updateInterval = setInterval(() => {
      if ('serviceWorker' in navigator && navigator.onLine) {
        navigator.serviceWorker.getRegistration().then(registration => {
          if (registration) {
            registration.update().catch(err => console.debug('Erro ao verificar atualização PWA:', err));
          }
        });
      }
    }, 15 * 60 * 1000);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(updateInterval);
      stopCleanup();
      stopQuotaMonitor();
    };
  }, []);

  const fetchProfile = async (uid: string) => {
    const CACHE_KEY = 'profile';
    let profileLoaded = false;

    const tryLoadFromCache = async (): Promise<boolean> => {
      try {
        const cached = await getCachedData<any>(CACHE_KEY);
        if (cached && cached.data && cached.data.id === uid) {
          setProfile(cached.data as any);
          return true;
        }
      } catch {}
      return false;
    };

    const tryFetchNetwork = async (query: any): Promise<any> => {
      try {
        const { data, error } = await query;
        if (error) throw error;
        return data;
      } catch {
        return null;
      }
    };

    if (!navigator.onLine) {
      const fromCache = await tryLoadFromCache();
      if (fromCache) {
        setLoading(false);
        return;
      }
    }

    try {
      const data = await tryFetchNetwork(
        supabase
          .from('profiles')
          .select('*, farms(name), retiro_capatazes(retiro_id)')
          .eq('id', uid)
          .single()
      );

      if (data) {
        const profileData = {
          ...data,
          retiro_ids: (data.retiro_capatazes as any[])?.map(rc => rc.retiro_id) || []
        };
        setProfile(profileData as any);
        profileLoaded = true;

        try {
          await cacheOfflineData(CACHE_KEY, { data: profileData, cachedAt: Date.now() });
        } catch {}

        if (navigator.onLine) {
          distributionSync.processQueue();
          transferSync.processQueue();
          mortalitySync.processQueue();
          confinementSync.processQueue();
          replacementSync.processQueue();
          batchSync.syncPendingBatches();
          preCacheAllData(profileData.farm_id).catch(console.error);
          if (profileData.farm_id) {
            PastoService.listarDisponiveis(profileData.farm_id).catch(err =>
              console.warn('Erro ao pré-carregar cache de pastos:', err)
            );
          }
        }
      } else if (!profileLoaded) {
        const fromCache = await tryLoadFromCache();
        if (fromCache) return;
      }
    } catch {
      if (!profileLoaded) {
        const fromCache = await tryLoadFromCache();
        if (!fromCache) {
          try {
            const { data: simpleData } = await supabase
              .from('profiles')
              .select('*, farms(name)')
              .eq('id', uid)
              .single();
            if (simpleData) {
              setProfile(simpleData as any);
              profileLoaded = true;
              try { await cacheOfflineData(CACHE_KEY, { data: simpleData, cachedAt: Date.now() }); } catch {}
            }
          } catch {
            const fromCache2 = await tryLoadFromCache();
            if (!fromCache2) {
              console.error('Critical profile fetch error');
            }
          }
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleProfileUpdate = (updated: Profile) => {
    setProfile(updated);
  };

  if (loading) {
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

  return (
    <BrowserRouter>
        <Routes>
          {/* Rota de desenvolvimento — acessível sem auth */}
          <Route path="/dev/components" element={
            <React.Suspense fallback={<div>Carregando...</div>}>
              <DevComponents />
            </React.Suspense>
          } />

          {session ? (
            <>
              <Route element={<AppLayout profile={profile} isOffline={isGlobalOffline} />}>
                <Route path="/" element={<Dashboard profile={profile} />} />
                <Route path="/dashboard" element={<DashboardPage profile={profile} />} />
                <Route path="/pastagens-analytics" element={<Dashboard profile={profile} />} />
                <Route path="/pastos" element={<PasturesLayout />}>
                  <Route index element={<Pastures profile={profile} />} />
                  <Route path="retiros" element={<PastureRetirosPage profile={profile} />} />
                  <Route path="cadastro" element={<PastureCadastroPage profile={profile} />} />
                  <Route path="importacao" element={<PastureImportacaoPage profile={profile} />} />
                </Route>
                <Route path="/rebanho" element={<HerdPage profile={profile} />} />
                <Route path="/campo" element={profile?.role === 'foreman' ? <Navigate to="/" /> : <FieldModePage profile={profile} />} />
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
                <Route path="*" element={<Navigate to="/" />} />
              </Route>
            </>
          ) : (
            <>
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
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
        theme="dark"
        position="bottom-right"
        toastOptions={{
          style: {
            background: 'var(--card)',
            border: '1px solid var(--border)',
            color: 'var(--card-foreground)',
            borderRadius: '8px',
            fontFamily: 'var(--font-body)',
            fontSize: '0.875rem',
          },
        }}
      />
    </ThemeProvider>
  );
};

export default App;
