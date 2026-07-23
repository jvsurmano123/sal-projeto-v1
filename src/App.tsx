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

import { setupOfflineSyncListeners, syncPendingData } from './lib/offlineSync';
import { mortalityService } from './features/mortality/services/mortalityService';
import { isOfflineReady } from './utils/offline-ready';
import { toast } from 'sonner';
import { Toaster } from 'sonner';
import { ThemeProvider } from './contexts/ThemeContext';
import { PastoService } from './services/pastoService';
import { HerdPage } from './features/herd';
import { ReportsPage } from './features/reports';
import { SettingsPage } from './features/settings';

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
      syncPendingData();
      mortalityService.syncPendingDeaths().catch(console.error);
    };
    const handleOffline = () => setIsGlobalOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    setupOfflineSyncListeners();

    // Listen for background sync messages from service worker
    if ('serviceWorker' in navigator && navigator.serviceWorker) {
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data?.type === 'BACKGROUND_SYNC_TRIGGER') {
          if (navigator.onLine) {
            syncPendingData();
            mortalityService.syncPendingDeaths().catch(console.error);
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
    };
  }, []);

  const fetchProfile = async (uid: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*, farms(name), retiro_capatazes(retiro_id)')
        .eq('id', uid)
        .single();

      if (error) throw error;

      if (data) {
        // Mapear os IDs de retiros para facilitar o acesso
        const profileData = {
          ...data,
          retiro_ids: (data.retiro_capatazes as any[])?.map(rc => rc.retiro_id) || []
        };
        setProfile(profileData as any);

        // Agora que temos o perfil, podemos tentar sincronizar e pré-carregar
        if (navigator.onLine) {
          syncPendingData();
          mortalityService.syncPendingDeaths().catch(console.error);
          if (profileData.farm_id) {
            PastoService.listarDisponiveis(profileData.farm_id).catch(err =>
              console.warn('Erro ao pré-carregar cache de pastos:', err)
            );
          }
        }
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      // Se der erro ao carregar retiro_capatazes (ex: 403), tenta sem o join
      try {
        const { data: simpleData, error: simpleError } = await supabase
          .from('profiles')
          .select('*, farms(name)')
          .eq('id', uid)
          .single();

        if (simpleError) throw simpleError;
        setProfile(simpleData as any);
      } catch (err) {
        console.error('Critical profile fetch error:', err);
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
