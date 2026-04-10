import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Link, useNavigate } from 'react-router-dom';
import logo from '../assets/logo.svg';

const Signup: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    if (authData.user) {
      const { data: farmData, error: farmError } = await supabase
        .from('farms')
        .insert({
          name: farmName,
          owner_id: authData.user.id
        })
        .select()
        .single();

      if (farmError) {
        setError("Erro ao criar fazenda: " + farmError.message);
        setLoading(false);
        return;
      }

      const { error: profileError } = await supabase.from('profiles').insert({
        id: authData.user.id,
        farm_id: farmData.id,
        full_name: fullName,
        role: 'admin',
        created_at: new Date().toISOString()
      });

      if (profileError) {
        setError("Erro ao criar perfil: " + profileError.message);
      } else {
        navigate('/');
      }
    }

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
      <div className="card reveal" style={{ width: '100%', maxWidth: '460px', textAlign: 'center' }}>
        <div style={{ marginBottom: '32px' }}>
          <img src={logo} alt="Máxima Agronegócios" style={{ width: '100%', maxWidth: '200px', marginBottom: '12px' }} />
          <h2 style={{ fontSize: '0.9rem', color: 'var(--support-green)', letterSpacing: '2px' }}>CADASTRO DE OPERAÇÃO</h2>
        </div>

        <form onSubmit={handleSignup}>
          <div className="section-grid" style={{ textAlign: 'left', marginBottom: '16px', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }} className="mobile-stack">
              <div>
                <label style={{ display: 'block', fontSize: '0.65rem', fontWeight: '800', marginBottom: '6px', color: 'var(--support-green)', textTransform: 'uppercase' }}>NOME COMPLETO</label>
                <input 
                  type="text" 
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="input-field"
                  placeholder="Seu Nome"
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.65rem', fontWeight: '800', marginBottom: '6px', color: 'var(--support-green)', textTransform: 'uppercase' }}>NOME DA FAZENDA</label>
                <input 
                  type="text" 
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  className="input-field"
                  placeholder="Ex: Fazenda Santa Maria"
                  required
                />
              </div>
            </div>
          </div>

          <div style={{ marginBottom: '16px', textAlign: 'left' }}>
            <label style={{ display: 'block', fontSize: '0.65rem', fontWeight: '800', marginBottom: '6px', color: 'var(--support-green)', textTransform: 'uppercase' }}>E-MAIL CORPORATIVO</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              placeholder="seu@email.com"
              required
            />
          </div>

          <div style={{ marginBottom: '24px', textAlign: 'left' }}>
            <label style={{ display: 'block', fontSize: '0.65rem', fontWeight: '800', marginBottom: '6px', color: 'var(--support-green)', textTransform: 'uppercase' }}>SENHA DE ACESSO</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              placeholder="••••••••"
              required
              minLength={6}
            />
          </div>

          {error && <p style={{ color: '#e74c3c', fontSize: '0.8rem', marginBottom: '16px', fontWeight: '600' }}>{error}</p>}

          <button 
            type="submit" 
            className="btn-primary" 
            style={{ width: '100%', justifyContent: 'center', height: '54px' }}
            disabled={loading}
          >
            {loading ? 'Configurando...' : 'CRIAR CONTA E FAZENDA'}
          </button>
        </form>

        <div style={{ marginTop: '24px', borderTop: '1px solid var(--glass-border)', paddingTop: '20px' }}>
          <p style={{ fontSize: '0.85rem', color: '#666' }}>
            Já possui acesso? <Link to="/login" style={{ color: 'var(--primary-neon)', fontWeight: '800', textDecoration: 'none' }}>Fazer Login</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Signup;
