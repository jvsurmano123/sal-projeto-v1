import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../hooks/useToast';
import { useOfflineData } from '../hooks/useOfflineData';
import type { Profile } from '../types';
import { 
  Search, Trash2, ShieldCheck, UserCircle, 
  AlertCircle, RefreshCw, CloudOff, Check, Copy,
  Map, Plus, X
} from 'lucide-react';

interface UsersProps {
  profile: Profile | null;
}

const Users: React.FC<UsersProps> = ({ profile }) => {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const {
    data: team,
    loading: teamLoading,
    error: fetchError,
    isOffline,
    isStale,
    refresh: refreshTeam
  } = useOfflineData<Profile>({
    key: profile?.farm_id ? `team_${profile.farm_id}` : 'team_loading',
    tableName: 'profiles',
    select: '*, retiro_capatazes(retiro_id, retiros(name))',
    filter: (q) => profile?.farm_id 
      ? q.eq('farm_id', profile.farm_id) 
      : q.is('id', null), // Don't fetch anything if farm_id is missing
    dependencies: [profile?.farm_id]
  });

  const { data: retiros } = useOfflineData<any>({
    key: profile?.farm_id ? `retiros_${profile.farm_id}` : 'retiros_loading',
    tableName: 'retiros',
    filter: (q) => profile?.farm_id 
      ? q.eq('farm_id', profile.farm_id).order('name') 
      : q.is('id', null),
    dependencies: [profile?.farm_id]
  });

  const [managingRetiros, setManagingRetiros] = useState<string | null>(null);

  const loading = teamLoading || !profile;

  const handleCopyLink = () => {
    if (!profile?.farm_id) {
      showToast('Erro ao identificar fazenda.', 'error');
      return;
    }
    const farmName = (profile as any)?.farms?.name || 'Fazenda';
    const link = `${window.location.origin}/signup?invite=${profile.farm_id}&name=${encodeURIComponent(farmName)}`;
    navigator.clipboard.writeText(link);
    setCopied(true);
    showToast('Link de convite copiado!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const roleLabels: Record<string, string> = {
    admin: 'Administrador',
    controller: 'Controller',
    foreman: 'Capataz Geral',
    cowboy: 'Vaqueiro',
    supplementer: 'Salgador'
  };

  const roleColors: Record<string, string> = {
    admin: '#76ab3d',
    controller: '#2e7d32',
    foreman: '#a67b5b',
    cowboy: '#5d4037',
    supplementer: '#1b5e20'
  };

  const handleRoleUpdate = async (userId: string, newRole: Profile['role']) => {
    if (userId === profile?.id) {
      showToast('Você não pode alterar seu próprio cargo.', 'error');
      return;
    }

    const { data, error } = await supabase.rpc('atualizar_cargo_membro', {
      p_user_id: userId,
      p_novo_cargo: newRole
    });

    if (error || (data && !data.success)) {
      showToast(data?.message || 'Erro ao atualizar cargo.', 'error');
    } else {
      showToast('Cargo atualizado com sucesso!', 'success');
      refreshTeam();
    }
  };

  const handleRemoveMember = async (userId: string, userName: string) => {
    if (userId === profile?.id) {
      showToast('Você não pode se remover da equipe.', 'error');
      return;
    }

    if (!confirm(`Deseja realmente remover ${userName} da equipe? Esta ação é imediata.`)) return;

    const { data, error } = await supabase.rpc('remover_membro_equipe', {
      p_user_id: userId
    });

    if (error || (data && !data.success)) {
      showToast(data?.message || 'Erro ao remover membro.', 'error');
    } else {
      showToast('Membro removido com sucesso!', 'success');
      refreshTeam();
    }
  };

  const handleAddRetiro = async (profileId: string, retiroId: string) => {
    const { error } = await supabase
      .from('retiro_capatazes')
      .insert([{ profile_id: profileId, retiro_id: retiroId }]);

    if (error) {
      showToast('Erro ao vincular retiro.', 'error');
    } else {
      showToast('Retiro vinculado com sucesso!', 'success');
      refreshTeam();
    }
  };

  const handleRemoveRetiro = async (id: string) => {
    const { error } = await supabase
      .from('retiro_capatazes')
      .delete()
      .eq('id', id);

    if (error) {
      showToast('Erro ao remover vínculo.', 'error');
    } else {
      showToast('Vínculo removido!', 'success');
      refreshTeam();
    }
  };

  const filteredTeam = team.filter(m => 
    m.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    roleLabels[m.role]?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return (
    <div className="reveal" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: '16px' }}>
      <RefreshCw className="spin" size={32} color="var(--primary-neon)" />
      <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Sincronizando equipe...</span>
    </div>
  );

  if (fetchError) return (
    <div className="reveal" style={{ padding: '40px', textAlign: 'center' }}>
      <AlertCircle size={48} color="#ff4d4f" style={{ marginBottom: '16px' }} />
      <h2 style={{ color: 'var(--text-primary)' }}>Erro ao carregar equipe</h2>
      <p style={{ color: 'var(--support-green)', marginBottom: '20px' }}>{fetchError.message || 'Erro desconhecido'}</p>
      <button onClick={() => refreshTeam()} className="btn-primary">Tentar Novamente</button>
    </div>
  );

  return (
    <div className="reveal">
      <header className="page-header">
        <div className="responsive-header">
          <div>
            <h1 className="page-title">Configurações de Equipe</h1>
            <p className="page-subtitle">Gerencie acessos, cargos e permissões da fazenda.</p>
          </div>
          <div className="header-actions">
             <div style={{ padding: '10px 20px', background: 'var(--bg-beige-light)', borderRadius: '16px', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', gap: '10px' }}>
               <ShieldCheck size={18} color="var(--primary-neon)" />
               <span style={{ fontWeight: '800', color: 'var(--text-primary)', fontSize: '0.9rem' }}>{team.length} Autorizados</span>
             </div>
          </div>
        </div>
      </header>

      <div style={{ marginBottom: '24px', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '300px' }}>
          <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--support-green)' }} />
          <input
            type="text"
            placeholder="Buscar por nome ou cargo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '14px 16px 14px 48px',
              borderRadius: '16px',
              border: '1px solid var(--glass-border)',
              background: 'var(--card-bg)',
              fontSize: '1rem',
              fontWeight: '500',
              outline: 'none',
              boxShadow: 'var(--shadow-sm)'
            }}
          />
        </div>

        <button
          onClick={() => { refreshTeam(); showToast('Sincronizando equipe...', 'success'); }}
          style={{
            display: 'flex', alignItems: 'center', gap: '8px', padding: '0 20px',
            background: isStale ? 'rgba(118, 171, 61, 0.1)' : 'white',
            borderRadius: '16px',
            border: `1px solid ${isStale ? 'var(--primary-neon)' : 'var(--glass-border)'}`,
            color: isStale ? 'var(--primary-neon)' : 'var(--accent-brown)',
            fontWeight: 700, cursor: 'pointer',
            boxShadow: 'var(--shadow-sm)'
          }}
        >
          <RefreshCw size={16} className={teamLoading ? 'spin' : ''} />
          <span>{isStale ? 'Sincronizar' : 'Atualizar'}</span>
        </button>

        {isOffline && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px', padding: '0 20px',
            background: 'rgba(166, 123, 91, 0.1)', borderRadius: '16px',
            border: '1px solid rgba(166, 123, 91, 0.3)',
            color: 'var(--accent-brown)', fontWeight: 700
          }}>
            <CloudOff size={16} />
            <span>Modo Offline</span>
          </div>
        )}
      </div>

      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        <div className="table-container users-team-table-wrap">
          <table className="responsive-table users-team-table">
            <thead>
              <tr style={{ background: 'var(--main-bg)' }}>
                <th style={{ padding: '20px 32px' }} className="text-overline">COLABORADOR</th>
                <th style={{ padding: '20px 32px' }} className="text-overline">CARGO E ACESSO</th>
                <th style={{ padding: '20px 32px' }} className="text-overline">STATUS</th>
                <th style={{ padding: '20px 32px', textAlign: 'right' }} className="text-overline">GERENCIAR</th>
              </tr>
            </thead>
            <tbody>
              {filteredTeam.map(member => (
                <tr key={member.id} className="table-row-hover users-team-row" style={{ borderBottom: '1px solid var(--glass-border)', transition: 'var(--transition)' }}>
                  <td data-label="Colaborador" style={{ padding: '24px 32px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <div style={{ 
                        width: '44px', height: '44px', borderRadius: '12px', 
                        background: 'var(--bg-beige-light)', display: 'flex', 
                        alignItems: 'center', justifyContent: 'center',
                        border: '1px solid var(--glass-border)'
                      }}>
                        <UserCircle size={24} color="var(--primary-dark)" />
                      </div>
                      <div>
                        <p style={{ fontWeight: '800', color: 'var(--text-primary)', fontSize: '1rem' }}>
                          {member.full_name} {member.id === profile?.id ? '(Você)' : ''}
                        </p>
                        <p style={{ fontSize: '0.75rem', color: 'var(--support-green)', fontWeight: '600' }}>
                           ENTROU EM {new Date(member.created_at).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td data-label="Cargo e acesso" style={{ padding: '24px 32px', verticalAlign: 'top' }}>
                    <div className="users-role-cell">
                    {member.id === profile?.id ? (
                      <div style={{ 
                        display: 'inline-flex', alignItems: 'center', gap: '8px', 
                        padding: '6px 14px', borderRadius: '10px', fontSize: '0.8rem',
                        background: `${roleColors[member.role]}20`,
                        color: roleColors[member.role],
                        fontWeight: '800',
                        border: `1px solid ${roleColors[member.role]}30`
                      }}>
                        <ShieldCheck size={14} />
                        {roleLabels[member.role]}
                      </div>
                    ) : (
                      <select 
                        className="users-role-select"
                        value={member.role}
                        onChange={(e) => handleRoleUpdate(member.id, e.target.value as any)}
                        style={{
                          background: 'var(--card-bg)',
                          border: '1px solid var(--glass-border)',
                          padding: '10px 12px',
                          borderRadius: '12px',
                          fontSize: '0.85rem',
                          fontWeight: '700',
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                          outline: 'none',
                          boxShadow: 'var(--shadow-sm)',
                          width: '100%',
                          maxWidth: '320px',
                          minHeight: '44px'
                        }}
                      >
                        {Object.entries(roleLabels).map(([val, label]) => (
                          <option key={val} value={val}>{label}</option>
                        ))}
                      </select>
                    )}

                    {member.role === 'foreman' && (
                      <div className="users-retiro-block" style={{ marginTop: '12px' }}>
                        <div className="users-retiro-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                          {(member as any).retiro_capatazes?.map((rc: any) => (
                            <div key={rc.retiro_id} className="users-retiro-chip" style={{ 
                              display: 'flex', alignItems: 'center', gap: '8px', 
                              padding: '8px 10px', borderRadius: '10px', background: 'var(--bg-beige-light)',
                              border: '1px solid var(--glass-border)', fontSize: '0.75rem', fontWeight: 700,
                              color: 'var(--accent-brown)',
                              flex: '1 1 auto',
                              minWidth: 'min(100%, 200px)'
                            }}>
                              <Map size={12} style={{ flexShrink: 0 }} />
                              <span style={{ flex: 1, minWidth: 0, wordBreak: 'break-word' }}>{rc.retiros?.name}</span>
                              {profile?.role === 'admin' && (
                                <button 
                                  type="button"
                                  onClick={() => handleRemoveRetiro(rc.id)}
                                  className="users-retiro-remove"
                                  aria-label="Remover vínculo com retiro"
                                >
                                  <X size={16} strokeWidth={2.25} aria-hidden />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                        
                        {profile?.role === 'admin' && (
                          managingRetiros === member.id ? (
                            <div className="users-retiro-manage-row" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                              <select 
                                className="input-field users-retiro-add-select"
                                style={{ padding: '10px 12px', fontSize: '0.8rem', height: 'auto', flex: '1 1 200px', minWidth: '0', minHeight: '44px' }}
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handleAddRetiro(member.id, e.target.value);
                                    setManagingRetiros(null);
                                  }
                                }}
                                defaultValue=""
                              >
                                <option value="" disabled>Vincular a...</option>
                                {retiros
                                  .filter(r => !(member as any).retiro_capatazes?.some((rc: any) => rc.retiro_id === r.id))
                                  .map(r => (
                                    <option key={r.id} value={r.id}>{r.name}</option>
                                  ))
                                }
                              </select>
                              <button type="button" onClick={() => setManagingRetiros(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', padding: '10px', minHeight: '44px', minWidth: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <X size={18} />
                              </button>
                            </div>
                          ) : (
                            <button 
                              type="button"
                              onClick={() => setManagingRetiros(member.id)}
                              className="users-btn-vincular"
                              style={{ 
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', 
                                background: 'none', border: '1px dashed var(--glass-border)',
                                padding: '10px 14px', borderRadius: '10px', fontSize: '0.75rem',
                                color: 'var(--support-green)', fontWeight: 700, cursor: 'pointer',
                                width: '100%',
                                minHeight: '44px'
                              }}
                            >
                              <Plus size={14} />
                              Vincular Retiro
                            </button>
                          )
                        )}
                      </div>
                    )}
                    </div>
                  </td>
                  <td data-label="Status" style={{ padding: '24px 32px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--primary-neon)' }}></div>
                      <span style={{ fontSize: '0.75rem', color: 'var(--primary-neon)', fontWeight: '800' }}>ATIVO</span>
                    </div>
                  </td>
                  <td data-label="Gerenciar" style={{ padding: '24px 32px', textAlign: 'right' }} className="users-td-actions">
                    {member.id !== profile?.id && (
                      <button 
                        type="button"
                        onClick={() => handleRemoveMember(member.id, member.full_name)}
                        style={{ 
                          background: 'none', border: 'none', color: '#ff4d4f', 
                          cursor: 'pointer', padding: '8px', borderRadius: '8px',
                          transition: 'all 0.2s ease'
                        }}
                        className="btn-danger-hover"
                        title="Remover da fazenda"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredTeam.length === 0 && (
            <div style={{ padding: '80px 20px', textAlign: 'center' }}>
              <AlertCircle size={64} color="var(--glass-border)" style={{ marginBottom: '24px' }} />
              <h3 style={{ color: 'var(--text-primary)', marginBottom: '8px' }}>Nenhum colaborador encontrado</h3>
              <p style={{ color: 'var(--support-green)', maxWidth: '400px', margin: '0 auto', fontSize: '0.9rem', lineHeight: '1.6' }}>
                {searchTerm 
                  ? 'Não encontramos nenhum membro que corresponda à sua busca.' 
                  : 'Sua equipe parece estar vazia. Se você sabe que existem usuários, verifique as políticas de RLS no Supabase.'}
              </p>
              {!searchTerm && (
                <div style={{ marginTop: '24px', padding: '16px', background: 'var(--bg-beige-light)', borderRadius: '12px', fontSize: '0.8rem', color: 'var(--accent-brown)', textAlign: 'left', maxWidth: '500px', margin: '24px auto 0' }}>
                   <strong>Dica Técnica (RLS):</strong> Certifique-se de que existe uma política no Supabase permitindo que usuários vejam outros perfis da mesma fazenda: 
                   <code style={{ display: 'block', marginTop: '8px', background: 'var(--card-bg)', padding: '8px', borderRadius: '4px' }}>
                     farm_id = (SELECT farm_id FROM profiles WHERE id = auth.uid())
                   </code>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="card reveal" style={{ marginTop: '40px', background: 'var(--primary-dark)', color: 'white', position: 'relative', overflow: 'hidden', padding: '32px' }}>
        <div style={{ position: 'absolute', top: '-10', right: '-5', fontSize: '15rem', color: 'rgba(255,255,255,0.03)', fontWeight: '900', pointerEvents: 'none' }}>+</div>
        
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', gap: '32px', alignItems: 'center', flexWrap: 'wrap' }}>
           <div style={{ flex: 2, minWidth: '300px' }}>
              <h3 style={{ marginBottom: '12px', fontSize: '1.4rem', color: 'white' }}>Convide novos membros</h3>
              <p style={{ fontSize: '1rem', opacity: 0.8, fontWeight: '500', lineHeight: '1.6' }}>
                Compartilhe o link de acesso exclusivo da sua fazenda. 
                Os novos colaboradores entrarão automaticamente como <strong>Vaqueiros</strong> e você poderá ajustar o cargo deles acima após o cadastro.
              </p>
           </div>
           
           <div style={{ flex: 1, minWidth: '200px' }}>
              <button 
                onClick={handleCopyLink}
                className="btn-primary" 
                style={{ 
                  background: 'var(--card-bg)', color: 'var(--text-primary)', 
                  border: 'none', padding: '16px 24px', width: '100%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px',
                  fontWeight: 800, fontSize: '0.9rem'
                }}
              >
                {copied ? <Check size={18} color="var(--primary-neon)" /> : <Copy size={18} />}
                <span>{copied ? 'LINK COPIADO!' : 'COPIAR LINK DE ACESSO'}</span>
              </button>
           </div>
        </div>
      </div>
      
      <style>{`
        /* Coluna cargo — bloco empilhado e legível em qualquer largura */
        .users-role-cell {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: 12px;
          max-width: 100%;
          min-width: 0;
        }
        /* Botão X: centralizado no eixo do chip (inclusive quando o nome quebra linha) */
        .users-retiro-chip {
          align-items: center !important;
        }
        .users-retiro-remove {
          flex-shrink: 0;
          margin: 0;
          margin-left: auto;
          align-self: center;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 44px;
          height: 44px;
          padding: 0;
          border: none;
          border-radius: 10px;
          background: none;
          color: #ff4d4f;
          cursor: pointer;
        }
        .users-retiro-remove:hover {
          background: rgba(255, 77, 79, 0.1) !important;
        }
        [data-theme="dark"] .users-retiro-remove:hover {
          background: rgba(255, 77, 79, 0.2) !important;
        }

        /* Hover alinhado ao tema (evita fundo “branco” no dark) */
        .table-row-hover:hover {
          background: var(--table-hover-bg) !important;
        }
        .btn-danger-hover:hover {
          background: rgba(255, 77, 79, 0.12);
        }
        [data-theme="dark"] .btn-danger-hover:hover {
          background: rgba(255, 77, 79, 0.18);
        }
        .spin { animation: spin 2s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

        /* Mobile / tablet: cartões empilhados em vez de scroll horizontal */
        @media (max-width: 1024px) {
          .users-team-table-wrap {
            overflow-x: visible;
          }
          .users-team-table {
            min-width: 0 !important;
            width: 100%;
            display: block;
          }
          .users-team-table thead {
            display: none;
          }
          .users-team-table tbody {
            display: block;
          }
          .users-team-table tbody tr.users-team-row {
            display: block;
            margin-bottom: 16px;
            border: 1px solid var(--glass-border);
            border-radius: 16px;
            background: var(--card-bg);
            overflow: hidden;
            border-bottom: none !important;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);
          }
          [data-theme="dark"] .users-team-table tbody tr.users-team-row {
            box-shadow: 0 2px 12px rgba(0, 0, 0, 0.25);
          }
          .users-team-table tbody td {
            display: block;
            width: 100% !important;
            padding: 14px 16px !important;
            border-bottom: 1px solid var(--glass-border);
            text-align: left !important;
            vertical-align: top !important;
          }
          .users-team-table tbody td:last-child {
            border-bottom: none;
          }
          .users-team-table tbody td::before {
            content: attr(data-label);
            display: block;
            font-size: 0.65rem;
            font-weight: 800;
            color: var(--support-green-light);
            margin-bottom: 10px;
            letter-spacing: 0.06em;
            text-transform: uppercase;
          }
          .users-team-table td.users-td-actions {
            text-align: right !important;
          }
          .users-team-table .users-role-select {
            max-width: none !important;
          }
          .users-team-table .users-btn-vincular {
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
};

export default Users;
