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
    <div className="reveal page-container">
      <header className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '20px' }}>
        <div>
          <h1 className="page-title">Gestão de Equipe</h1>
          <p className="page-subtitle">Diretório de colaboradores e controle de acessos</p>
        </div>
        <div style={{ padding: '12px 24px', background: 'var(--main-bg)', borderRadius: '16px', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="icon-box" style={{ width: '32px', height: '32px', borderRadius: '8px' }}>
             <UsersIcon size={18} />
          </div>
          <span style={{ fontWeight: '800', color: 'var(--primary-dark)', fontSize: '1rem' }}>{team.length} Colaboradores</span>
        </div>
      </header>

      <div className="card" style={{ padding: '0', overflow: 'hidden', border: '1px solid var(--glass-border)' }}>
        <div style={{ padding: '24px 32px', borderBottom: '1px solid var(--glass-border)', background: 'var(--main-bg)', opacity: 0.9 }}>
           <h3 className="text-overline" style={{ color: 'var(--support-green)', margin: 0 }}>LISTA DE ACESSOS AUTORIZADOS</h3>
        </div>
        
        <div className="custom-scrollbar" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '900px' }}>
            <thead>
              <tr style={{ background: 'var(--main-bg)' }}>
                <th style={{ padding: '20px 32px' }} className="text-overline">COLABORADOR</th>
                <th style={{ padding: '20px 32px' }} className="text-overline">FUNÇÃO ESTRATÉGICA</th>
                <th style={{ padding: '20px 32px' }} className="text-overline">DATA DE REGISTRO</th>
                <th style={{ padding: '20px 32px' }} className="text-overline">STATUS</th>
                <th style={{ padding: '20px 32px', textAlign: 'right' }} className="text-overline">AÇÕES</th>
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

      <div className="card reveal" style={{ marginTop: '40px', background: 'var(--primary-dark)', color: 'white', position: 'relative', overflow: 'hidden', border: 'none' }}>
        <div style={{ position: 'absolute', top: '-20%', right: '-5%', fontSize: '20rem', color: 'var(--primary-neon)', opacity: 0.1, fontWeight: '900', pointerEvents: 'none', lineHeight: 1 }}>M</div>
        
        <div style={{ position: 'relative', zIndex: 1 }}>
           <h3 style={{ marginBottom: '16px', fontSize: '1.6rem', color: 'white', fontFamily: 'var(--font-title)', fontWeight: 800 }}>Expandir a Operação</h3>
           <p style={{ fontSize: '1.05rem', color: 'rgba(255,255,255,0.7)', marginBottom: '32px', maxWidth: '640px', fontWeight: '500', lineHeight: 1.6 }}>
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
