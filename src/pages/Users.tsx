import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types';
import { Users as UsersIcon, Shield, User, ChevronRight, Copy, Check } from 'lucide-react';

interface UsersProps {
  profile: Profile | null;
}

const Users: React.FC<UsersProps> = ({ profile }) => {
  const [team, setTeam] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchTeam();
  }, [profile]);

  const fetchTeam = async () => {
    if (!profile?.farm_id) return;
    setLoading(true);

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('farm_id', profile.farm_id);

    if (data) setTeam(data);
    setLoading(false);
  };

  const handleCopyLink = () => {
    const link = window.location.origin + '/signup';
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const roleLabels: Record<string, string> = {
    admin: 'Escritório / Admin',
    foreman: 'Capataz Geral',
    cowboy: 'Vaqueiro de Lote',
    supplementer: 'Logística / Sal'
  };

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)' }}>Mapeando hierarquia da equipe...</div>;

  return (
    <div className="reveal">
      <header style={{ marginBottom: '48px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '2.5rem', marginBottom: '8px' }}>Gestão de Equipe</h1>
          <p style={{ color: 'var(--support-green)', fontSize: '1.1rem', fontWeight: '500' }}>Diretório de colaboradores e controle de acessos</p>
        </div>
        <div style={{ padding: '12px 24px', background: 'var(--bg-beige-light)', borderRadius: '16px', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '32px', height: '32px', background: 'var(--primary-dark)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
             <UsersIcon size={18} color="var(--primary-neon)" />
          </div>
          <span style={{ fontWeight: '800', color: 'var(--primary-dark)', fontSize: '1rem' }}>{team.length} Colaboradores</span>
        </div>
      </header>

      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        <div style={{ padding: '24px 32px', borderBottom: '1px solid var(--glass-border)', background: '#fcfbf9' }}>
           <h3 style={{ fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--support-green)' }}>Lista de Acessos Autorizados</h3>
        </div>
        
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: '#fcfbf9' }}>
                <th style={{ padding: '20px 32px', fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px' }}>COLABORADOR</th>
                <th style={{ padding: '20px 32px', fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px' }}>FUNÇÃO ESTRATÉGICA</th>
                <th style={{ padding: '20px 32px', fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px' }}>DATA DE REGISTRO</th>
                <th style={{ padding: '20px 32px', fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px' }}>STATUS</th>
                <th style={{ padding: '20px 32px', fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px', textAlign: 'right' }}>AÇÕES</th>
              </tr>
            </thead>
            <tbody>
              {team.map(member => (
                <tr key={member.id} style={{ borderBottom: '1px solid var(--glass-border)', transition: 'var(--transition)' }} className="table-row-hover">
                  <td style={{ padding: '24px 32px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <div style={{ 
                        width: '48px', height: '48px', borderRadius: '14px', 
                        background: 'var(--bg-beige-light)', display: 'flex', 
                        alignItems: 'center', justifyContent: 'center',
                        border: '1px solid var(--glass-border)'
                      }}>
                        <User size={24} color="var(--primary-dark)" />
                      </div>
                      <div>
                        <p style={{ fontWeight: '800', color: 'var(--primary-dark)', fontSize: '1.05rem' }}>{member.full_name}</p>
                        <p style={{ fontSize: '0.8rem', color: 'var(--support-green)', fontWeight: '500' }}>
                           ID: #{member.id.substring(0, 8)}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '24px 32px' }}>
                    <div style={{ 
                      display: 'inline-flex', alignItems: 'center', gap: '8px', 
                      padding: '6px 14px', borderRadius: '20px', fontSize: '0.8rem',
                      background: member.role === 'admin' ? 'rgba(118, 171, 61, 0.1)' : 'var(--bg-beige-light)',
                      color: member.role === 'admin' ? 'var(--primary-neon)' : 'var(--primary-dark)',
                      fontWeight: '800',
                      border: '1px solid',
                      borderColor: member.role === 'admin' ? 'rgba(118, 171, 61, 0.2)' : 'var(--glass-border)'
                    }}>
                      {member.role === 'admin' && <Shield size={14} />}
                      {roleLabels[member.role] || member.role}
                    </div>
                  </td>
                  <td style={{ padding: '24px 32px', fontSize: '0.9rem', color: 'var(--support-green)', fontWeight: '500' }}>
                    {new Date(member.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}
                  </td>
                  <td style={{ padding: '24px 32px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--primary-neon)', boxShadow: '0 0 8px var(--primary-neon)' }}></div>
                      <span style={{ fontSize: '0.8rem', color: 'var(--primary-neon)', fontWeight: '800', textTransform: 'uppercase' }}>ATIVO</span>
                    </div>
                  </td>
                  <td style={{ padding: '24px 32px', textAlign: 'right' }}>
                     <button style={{ background: 'none', border: 'none', color: '#ccc', cursor: 'pointer' }}>
                        <ChevronRight size={20} />
                     </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card reveal" style={{ marginTop: '40px', background: 'var(--primary-dark)', color: 'white', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: '-10%', right: '-5%', fontSize: '15rem', color: 'rgba(255,255,255,0.03)', fontWeight: '900', pointerEvents: 'none' }}>M</div>
        
        <div style={{ position: 'relative', zIndex: 1 }}>
           <h3 style={{ marginBottom: '16px', fontSize: '1.4rem', color: 'white' }}>Expandir a Operação</h3>
           <p style={{ fontSize: '1.05rem', opacity: 0.8, marginBottom: '32px', maxWidth: '600px', fontWeight: '500' }}>
             Para adicionar novos membros à equipe, compartilhe o link de acesso exclusivo da sua fazenda. 
             Os novos colaboradores deverão utilizar o e-mail corporativo para o registro.
           </p>
           
           <div style={{ display: 'flex', gap: '16px' }}>
              <button 
                onClick={handleCopyLink}
                className="btn-primary" 
                style={{ 
                  background: 'white', color: 'var(--primary-dark)', 
                  border: 'none', gap: '12px'
                }}
              >
                {copied ? <Check size={18} color="var(--primary-neon)" /> : <Copy size={18} />}
                <span>{copied ? 'LINK COPIADO!' : 'COPIAR LINK DE CONVITE'}</span>
              </button>
              
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontWeight: '600', color: 'var(--text-main)' }}>{profile?.full_name}</span>
                </div>
           </div>
        </div>
      </div>
      
      <style>{`
        .table-row-hover:hover {
          background: #fbfbfc !important;
        }
      `}</style>
    </div>
  );
};

export default Users;
