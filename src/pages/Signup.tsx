import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Logo from '../components/Logo';

const Signup: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [invitedFarm, setInvitedFarm] = useState<{ id: string, name: string } | null>(null);

  // Persistence and Verification logic
  useEffect(() => {
    const inviteParam = searchParams.get('invite');
    const nameParam = searchParams.get('name');
    const storedInvite = localStorage.getItem('pending_invite');
    
    // Prioritize URL param, fallback to stored
    const activeInvite = inviteParam || storedInvite;

    if (activeInvite) {
      if (inviteParam) {
        localStorage.setItem('pending_invite', inviteParam);
      }
      
      // Fetch farm details for verification - Graceful approach
      const fetchFarm = async () => {
        const { data, error } = await supabase
          .from('farms')
          .select('id, name')
          .eq('id', activeInvite); // No .single() to avoid 406 if RLS blocks
        
        if (!error && data && data.length > 0) {
          setInvitedFarm(data[0]);
        } else if (nameParam) {
          // Fallback to name from URL if DB is locked for public
          setInvitedFarm({ id: activeInvite, name: decodeURIComponent(nameParam) });
        }
      };
      fetchFarm();
    }
  }, [searchParams]);

  const inviteFarmId = invitedFarm?.id || searchParams.get('invite') || localStorage.getItem('pending_invite');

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
      let farmId = inviteFarmId;

      // If no invite code, create a new farm (Admin signup)
      if (!farmId) {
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
        farmId = farmData.id;
      }

      // ROBUST: Use upsert because some Supabase triggers might create a skeleton profile
      const { error: profileError } = await supabase.from('profiles').upsert({
        id: authData.user.id,
        farm_id: farmId,
        full_name: fullName,
        role: inviteFarmId ? 'cowboy' : 'admin',
        created_at: new Date().toISOString()
      });

      if (profileError) {
        setError("Erro ao criar perfil: " + profileError.message);
      } else {
        // Clean up pending invite on success
        localStorage.removeItem('pending_invite');
        navigate('/');
      }
    }

    setLoading(false);
  };

  return (
    <div className="auth-page-container grafismo-m">
      <div className="card reveal" style={{ width: '100%', maxWidth: '460px', textAlign: 'center' }}>
        <div style={{ marginBottom: '32px' }}>
          <div className="logo-container" style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
            <Logo style={{ width: '100%', maxWidth: '200px' }} />
          </div>
          <h2 style={{ fontSize: '0.9rem', color: 'var(--support-green)', letterSpacing: '2px' }}>{inviteFarmId ? 'ACESSO DE COLABORADOR' : 'CADASTRO DE OPERAÇÃO'}</h2>
        </div>

        <form onSubmit={handleSignup}>
          <div className="section-grid" style={{ textAlign: 'left', marginBottom: '16px', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: inviteFarmId ? '1fr' : '1fr 1fr', gap: '16px' }} className="mobile-stack">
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
              {!inviteFarmId && (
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
              )}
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
          
          {inviteFarmId && (
            <div style={{ 
              marginBottom: '16px', 
              padding: '12px', 
              background: 'rgba(118,171,61,0.05)', 
              borderRadius: '12px',
              border: '1px solid var(--primary-neon)',
              fontSize: '0.8rem',
              color: 'var(--primary-dark)',
              fontWeight: '600',
              textAlign: 'left'
            }}>
              <p style={{ color: 'var(--primary-neon)', fontWeight: '800', fontSize: '0.65rem', marginBottom: '4px', textTransform: 'uppercase' }}>CONVITE CONFIRMADO</p>
              Você está entrando para a equipe da:
              <p style={{ fontSize: '1rem', fontWeight: '900', color: 'var(--primary-dark)', marginTop: '2px' }}>
                {invitedFarm?.name || 'Fazenda Parceira'}
              </p>
            </div>
          )}

          <button 
            type="submit" 
            className="btn-primary" 
            style={{ width: '100%', justifyContent: 'center', height: '54px' }}
            disabled={loading}
          >
            {loading ? 'Configurando...' : (inviteFarmId ? 'FINALIZAR REGISTRO' : 'CRIAR CONTA E FAZENDA')}
          </button>
        </form>

        <div style={{ marginTop: '24px', borderTop: '1px solid var(--glass-border)', paddingTop: '20px' }}>
          <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)' }}>
            {inviteFarmId ? 'Pertence a outra fazenda?' : 'Já possui acesso?'} 
            <Link to={inviteFarmId ? '/signup' : '/login'} style={{ color: 'var(--primary-neon)', fontWeight: '800', textDecoration: 'none', marginLeft: '4px' }}>
              {inviteFarmId ? 'Criar minha própria fazenda' : 'Fazer Login'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Signup;
