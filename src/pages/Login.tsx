import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo';

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) setError(error.message);
    setLoading(false);
  };

  return (
    <div style={{ 
      height: '100vh', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      background: 'var(--primary-dark)',
      position: 'relative',
      padding: '20px'
    }} className="grafismo-m">
      <div className="card reveal" style={{ width: '100%', maxWidth: '420px', textAlign: 'center' }}>
        <div style={{ marginBottom: '40px' }}>
          <div className="logo-container" style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
            <Logo style={{ width: '100%', maxWidth: '220px' }} />
          </div>
          <h2 style={{ fontSize: '1rem', color: 'var(--support-green)', letterSpacing: '2px' }}>CONTROLADORIA</h2>
        </div>

        <form onSubmit={handleLogin}>
          <div style={{ marginBottom: '22px', textAlign: 'left' }}>
            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px' }}>E-MAIL</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              placeholder="seu@email.com"
              required
            />
          </div>

          <div style={{ marginBottom: '32px', textAlign: 'left' }}>
            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px' }}>SENHA</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              placeholder="••••••••"
              required
            />
          </div>

          {error && <p style={{ color: '#e74c3c', fontSize: '0.8rem', marginBottom: '16px', fontWeight: '600' }}>{error}</p>}

          <button 
            type="submit" 
            className="btn-primary" 
            style={{ width: '100%', justifyContent: 'center', height: '54px' }}
            disabled={loading}
          >
            {loading ? 'Entrando...' : 'ACESSAR PAINEL ESTRATÉGICO'}
          </button>
        </form>

        <div style={{ marginTop: '32px', borderTop: '1px solid var(--glass-border)', paddingTop: '24px' }}>
          <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)', marginBottom: '12px' }}>
            Novo na Máxima? <Link to="/signup" style={{ color: 'var(--primary-neon)', fontWeight: '800', textDecoration: 'none' }}>Cadastre sua fazenda</Link>
          </p>
          <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>
            Solicite seu acesso direto ao administrador se for colaborador.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
