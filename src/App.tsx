import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import type { Profile } from './types';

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
    
    if (error) {
      console.error('Error fetching profile:', error);
    }
    
    if (data) setProfile(data);
    setLoading(false);
  };

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'var(--primary-dark)', color: 'white' }}>Carregando...</div>;
  }

  return (
    <BrowserRouter>
      {session ? (
        <div className="app-container">
          <Sidebar profile={profile} />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<Dashboard profile={profile} />} />
              <Route path="/pastos" element={<Pastures profile={profile} />} />
              <Route path="/rebanho" element={<Herd profile={profile} />} />
              <Route path="/distribuicao" element={<Distribution profile={profile} />} />
              <Route path="/suplementos" element={<Supplements profile={profile} />} />
              <Route path="/usuarios" element={<Users profile={profile} />} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </main>
        </div>
      ) : (
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      )}
    </BrowserRouter>
  );
};

export default App;
