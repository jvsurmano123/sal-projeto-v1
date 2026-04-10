import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import type { Profile } from './types';
import logo from './assets/logo.svg';

// Pages
import Login from './pages/Login';
import Signup from './pages/Signup';
import ErrorBoundary from './components/ErrorBoundary';
// Pages - Lazy Loaded
const Dashboard           = React.lazy(() => import('./pages/Dashboard'));
const Pastures            = React.lazy(() => import('./pages/Pastures'));
const Herd                = React.lazy(() => import('./pages/Herd'));
const Distribution        = React.lazy(() => import('./pages/Distribution'));
const Supplements         = React.lazy(() => import('./pages/Supplements'));
const Users               = React.lazy(() => import('./pages/Users'));
const FieldMode           = React.lazy(() => import('./pages/FieldMode'));
const DistributionHistory = React.lazy(() => import('./pages/DistributionHistory'));

import Sidebar from './components/Sidebar';
import BottomNav from './components/BottomNav';
import { setupOfflineSyncListeners, syncPendingData } from './lib/offlineSync';
import { ToastProvider } from './hooks/useToast';

const App: React.FC = () => {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
    setupOfflineSyncListeners();
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        fetchProfile(session.user.id);
        if (navigator.onLine) syncPendingData();
      }
      else setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        fetchProfile(session.user.id);
        if (navigator.onLine) syncPendingData();
      }
      else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (uid: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .single();
    if (error) console.error('Error fetching profile:', error);
    if (data) setProfile(data);
    setLoading(false);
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
    <ToastProvider>
      <BrowserRouter>
        {session ? (
          <div className="app-container">

            {/* ── Mobile Header ── */}
            <header className="mobile-header">
              <img src={logo} alt="Máxima Agronegócios" className="mobile-logo" />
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
                  <Routes>
                    <Route path="/"            element={<Dashboard    profile={profile} />} />
                    <Route path="/pastos"      element={<Pastures     profile={profile} />} />
                    <Route path="/rebanho"     element={<Herd         profile={profile} />} />
                    <Route path="/distribuicao" element={<Distribution profile={profile} />} />
                    <Route path="/campo"       element={<FieldMode    profile={profile} />} />
                    <Route path="/historico"   element={<DistributionHistory profile={profile} />} />
                    <Route path="/suplementos" element={<Supplements  profile={profile} />} />
                    <Route path="/usuarios"    element={<Users        profile={profile} />} />
                    <Route path="*"            element={<Navigate to="/" />} />
                  </Routes>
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
          </div>
        ) : (
          <Routes>
            <Route path="/login"  element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="*"       element={<Navigate to="/login" />} />
          </Routes>
        )}
      </BrowserRouter>
    </ToastProvider>
  );
};

export default App;
