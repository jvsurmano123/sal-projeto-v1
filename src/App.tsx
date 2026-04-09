import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { supabase } from './lib/supabase';
import type { Profile } from './types';
import logo from './assets/logo.svg';

// Pages
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Pastures from './pages/Pastures';
import Herd from './pages/Herd';
import Distribution from './pages/Distribution';
import Supplements from './pages/Supplements';
import Users from './pages/Users';
import Sidebar from './components/Sidebar';

const App: React.FC = () => {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) fetchProfile(session.user.id);
      else setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) fetchProfile(session.user.id);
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
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        background: 'linear-gradient(135deg, var(--primary-dark) 0%, #1a2820 100%)',
        color: 'white',
        fontFamily: 'var(--font-display)',
        fontSize: '1.125rem',
        fontWeight: 600,
        gap: '20px'
      }}>
        <div className="loading-spinner" style={{
          width: '40px',
          height: '40px',
          borderWidth: '3px',
          borderTopColor: 'var(--primary-neon)'
        }} />
        <div className="reveal">Carregando Máxima...</div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      {session ? (
        <div className="app-container">

          {/* ── Mobile Header ── */}
          <header className="mobile-header">
            <img src={logo} alt="Máxima Agronegócios" className="mobile-logo" />
            <button 
              className="menu-toggle" 
              onClick={() => setIsMobileMenuOpen(v => !v)}
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </header>

          <Sidebar
            profile={profile}
            isOpen={isMobileMenuOpen}
            isCollapsed={isSidebarCollapsed}
            onClose={() => setIsMobileMenuOpen(false)}
            onToggleCollapse={() => setIsSidebarCollapsed(v => !v)}
          />

          {/* ── Background accent ── */}
          <div className="bg-grafismo-m" />

          {/* ── Main Content ── */}
          <main className={`main-content ${isSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
            <div className="reveal">
              <Routes>
                <Route path="/"            element={<Dashboard    profile={profile} />} />
                <Route path="/pastos"      element={<Pastures     profile={profile} />} />
                <Route path="/rebanho"     element={<Herd         profile={profile} />} />
                <Route path="/distribuicao" element={<Distribution profile={profile} />} />
                <Route path="/suplementos" element={<Supplements  profile={profile} />} />
                <Route path="/usuarios"    element={<Users        profile={profile} />} />
                <Route path="*"            element={<Navigate to="/" />} />
              </Routes>
            </div>
          </main>

          {/* ── Mobile overlay backdrop ── */}
          {isMobileMenuOpen && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(10, 20, 14, 0.6)',
                backdropFilter: 'blur(4px)',
                zIndex: 950,
                animation: 'fadeIn 200ms ease-in'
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
  );
};

export default App;