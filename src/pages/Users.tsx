import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types';
import { Users as UsersIcon, Shield, User, ChevronRight, Copy, Check, CloudOff, RefreshCw } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useOfflineData } from '../hooks/useOfflineData';

interface UsersProps {
  profile: Profile | null;
}

const Users: React.FC<UsersProps> = ({ profile }) => {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    data: team,
    loading: teamLoading,
    isStale,
    refresh: refreshTeam
  } = useOfflineData<Profile>({
    key: `team_${profile?.farm_id}`,
    tableName: 'profiles',
    filter: (q) => q.eq('farm_id', profile?.farm_id),
    dependencies: [profile?.farm_id]
  });

  const loading = teamLoading || isSubmitting;

  const handleCopyLink = () => {
    const link = window.location.origin + '/signup';
    navigator.clipboard.writeText(link);
    setCopied(true);
    showToast('Link de convite copiado!', 'success');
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
      <header className="page-header">
        <div className="responsive-header">
          <div>
            <h1 className="page-title">Equipe</h1>
            <p className="page-subtitle">Diretório de colaboradores e acessos.</p>
          </div>
          <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
             <div style={{ padding: '10px 20px', background: 'var(--bg-beige-light)', borderRadius: '16px', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', gap: '10px' }}>
               <UsersIcon size={18} color="var(--primary-neon)" />
               <span style={{ fontWeight: '800', color: 'var(--primary-dark)', fontSize: '0.9rem' }}>{team.length} Colaboradores</span>
             </div>
             {isStale && (
               <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', background: 'rgba(166, 123, 91, 0.1)', borderRadius: '12px', border: '1px solid rgba(166, 123, 91, 0.3)' }}>
                 <CloudOff size={14} color="var(--accent-brown)" />
                 <span style={{ fontSize: '0.75rem', color: 'var(--accent-brown)', fontWeight: '700' }}>Dados desatualizados</span>
                 <button
                   onClick={() => { refreshTeam(); showToast('Equipe atualizada!', 'success'); }}
                   style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '2px' }}
                   title="Atualizar dados"
                 >
                   <RefreshCw size={14} color="var(--accent-brown)" />
                 </button>
               </div>
             )}
          </div>
        </div>
      </header>

      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        <div className="card-header responsive-header">
           <h3 className="text-overline" style={{ margin: 0, color: 'var(--support-green)' }}>Lista de Acessos Autorizados</h3>
        </div>
        
        <div className="table-container">
          <table className="responsive-table">
            <thead>
              <tr style={{ background: 'var(--main-bg)' }}>
                <th style={{ padding: '20px 32px' }} className="text-overline">COLABORADOR</th>
                <th style={{ padding: '20px 32px' }} className="text-overline">FUNÇÃO</th>
                <th style={{ padding: '20px 32px' }} className="text-overline">REGISTRO</th>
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

      <div className="card reveal" style={{ marginTop: '40px', background: 'var(--primary-dark)', color: 'white', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: '-10%', right: '-5%', fontSize: '15rem', color: 'rgba(255,255,255,0.03)', fontWeight: '900', pointerEvents: 'none' }}>M</div>
        
        <div style={{ position: 'relative', zIndex: 1 }}>
           <h3 style={{ marginBottom: '16px', fontSize: '1.4rem', color: 'white' }}>Expandir a Operação</h3>
           <p style={{ fontSize: '1.05rem', opacity: 0.8, marginBottom: '32px', maxWidth: '600px', fontWeight: '500' }}>
             Para adicionar novos membros à equipe, compartilhe o link de acesso exclusivo da sua fazenda. 
             Os novos colaboradores deverão utilizar o e-mail corporativo para o registro.
           </p>
           
           <div className="header-actions">
              <button 
                onClick={handleCopyLink}
                className="btn-primary" 
                style={{ 
                  background: 'white', color: 'var(--primary-dark)', 
                  border: 'none', gap: '12px', flex: 1, justifyContent: 'center'
                }}
              >
                {copied ? <Check size={18} color="var(--primary-neon)" /> : <Copy size={18} />}
                <span>{copied ? 'LINK COPIADO!' : 'COPIAR LINK'}</span>
              </button>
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
