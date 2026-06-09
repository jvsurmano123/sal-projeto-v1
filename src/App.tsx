import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import type { Profile } from './types';
import Logo from './components/Logo';
import SyncStatusIndicator from './components/transfers/SyncStatusIndicator';
// SyncStatusIndicator is used via PendingSyncModal and TransferPage

// Pages
import Login from './pages/Login';
import Signup from './pages/Signup';
import ErrorBoundary from './components/ErrorBoundary';
import PWAUpdateToast from './components/PWAUpdateToast';
// Pages - Core (Eagerly Loaded for Offline Reliability)
import Dashboard from './pages/Dashboard';
import Pastures from './pages/Pastures';
import PasturesLayout from './pages/PasturesLayout';
import PastureRetirosPage from './pages/PastureRetirosPage';
import PastureCadastroPage from './pages/PastureCadastroPage';
import PastureImportacaoPage from './pages/PastureImportacaoPage';
import Herd from './pages/Herd';
import FieldMode from './pages/FieldMode';
import TransferPage from './pages/TransferPage';

// Pages - Management & History (Lazy Loaded)
const Supplements         = React.lazy(() => import('./pages/Supplements'));
const Users               = React.lazy(() => import('./pages/Users'));
const DistributionHistory = React.lazy(() => import('./pages/DistributionHistory'));
const TransferHistory   = React.lazy(() => import('./pages/TransferHistory'));
const ApprovalsPage     = React.lazy(() => import('./pages/ApprovalsPage'));

// Pages - Dev (Lazy Loaded)
const DevComponents     = React.lazy(() => import('./pages/DevComponents'));

import Sidebar from './components/Sidebar';
import BottomNav from './components/BottomNav';
import { setupOfflineSyncListeners, syncPendingData } from './lib/offlineSync';
import { Toaster } from 'sonner';
import { ThemeProvider } from './contexts/ThemeContext';
import { PastoService } from './services/pastoService';

const AppContent: React.FC = () => {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isGlobalOffline, setIsGlobalOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setIsGlobalOffline(false);
      syncPendingData();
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

  if (loading) {
    return (
      <div style={{
        display: 'flex', justifyContent: 'center', alignItems: 'center',
        height: '100vh', background: 'var(--primary-dark)',
        color: 'white', fontFamily: 'var(--font-display)', fontSize: '1rem', fontWeight: 600,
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
              <Route path="/" element={
                <div className="app-container">
                  {/* ── Offline Banner ── */}
                  {isGlobalOffline && (
                    <div style={{
                      position: 'fixed',
                      top: 0,
                      left: 0,
                      right: 0,
                      zIndex: 9999,
                      background: 'var(--accent-brown)',
                      color: '#fff',
                      textAlign: 'center',
                      padding: '6px 16px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      letterSpacing: '0.05em',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px'
                    }}>
                      <span>MODO OFFLINE — Dados salvos localmente serão sincronizados quando reconectar</span>
                    </div>
                  )}

                  {/* ── Mobile Header ── */}
                  <header className="mobile-header">
                    <div className="logo-container">
                      <Logo className="mobile-logo" style={{ height: '32px', width: 'auto' }} />
                    </div>
                    <SyncStatusIndicator />
                  </header>

                  <Sidebar
                    profile={profile}
                    isOpen={isMobileMenuOpen}
                    isCollapsed={isSidebarCollapsed}
                    onClose={() => setIsMobileMenuOpen(false)}
                    onToggleCollapse={() => setIsSidebarCollapsed(v => !v)}
                  />

                  {/* ── Bottom Navigation (Mobile/Tablet Only) ── */}
                  <BottomNav profile={profile} />

                  {/* ── Background accent ── */}
                  <div className="bg-grafismo-m" />

                  {/* ── Main Content ── */}
                  <main className={`main-content ${isSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
                    <ErrorBoundary>
                      <React.Suspense fallback={
                        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', color: 'var(--primary-dark)', fontFamily: 'var(--font-display)', fontWeight: 800 }}>
                          Carregando módulo...
                        </div>
                      }>
                        <Dashboard profile={profile} />
                      </React.Suspense>
                    </ErrorBoundary>
                  </main>

                  {/* ── Mobile overlay backdrop ── */}
                  {isMobileMenuOpen && (
                    <div
                      style={{
                        position: 'fixed', inset: 0,
                        background: 'rgba(10, 20, 14, 0.45)',
                        backdropFilter: 'blur(3px)',
                        zIndex: 950,
                      }}
                      onClick={() => setIsMobileMenuOpen(false)}
                    />
                  )}

                  {/* ── PWA Update Toast ── */}
                  <PWAUpdateToast onRefresh={() => window.__pwaUpdateSW?.()} />
                </div>
              } />
              <Route path="/pastos" element={<PasturesLayout />}>
                <Route index element={<Pastures profile={profile} />} />
                <Route path="retiros" element={<PastureRetirosPage profile={profile} />} />
                <Route path="cadastro" element={<PastureCadastroPage profile={profile} />} />
                <Route path="importacao" element={<PastureImportacaoPage profile={profile} />} />
              </Route>
              <Route path="/rebanho" element={<Herd profile={profile} />} />
              <Route path="/campo" element={profile?.role === 'foreman' ? <Navigate to="/" /> : <FieldMode profile={profile} />} />
              <Route path="/historico" element={<DistributionHistory profile={profile} />} />
              <Route path="/suplementos" element={<Supplements profile={profile} />} />
              <Route path="/usuarios" element={<Users profile={profile} />} />
              <Route path="/transferencia" element={<TransferPage profile={profile} />} />
              <Route path="/transferencias" element={<TransferHistory profile={profile} />} />
              <Route path="/aprovacoes" element={<ApprovalsPage profile={profile} />} />
              <Route path="*" element={<Navigate to="/" />} />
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
            background: '#13110e',
            border: '1px solid rgba(255,255,255,0.16)',
            color: '#fafafa',
            borderRadius: '12px',
            fontFamily: 'Switzer, system-ui, sans-serif',
            fontSize: '0.875rem',
          },
        }}
      />
    </ThemeProvider>
  );
};

export default App;
