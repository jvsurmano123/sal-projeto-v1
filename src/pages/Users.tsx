import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types';
import { Users as UsersIcon, Shield, User, ChevronRight, Copy, Check, Plus, X, Mail, KeyRound } from 'lucide-react';

interface UsersProps {
  profile: Profile | null;
}

const Users: React.FC<UsersProps> = ({ profile }) => {
  const [team, setTeam] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  
  // Form state
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserFullName, setNewUserFullName] = useState('');
  const [newUserRole, setNewUserRole] = useState<'admin' | 'foreman' | 'cowboy' | 'supplementer'>('cowboy');
  const [creatingUser, setCreatingUser] = useState(false);

  useEffect(() => {
    fetchTeam();
  }, [profile]);

  const fetchTeam = async () => {
    if (!profile?.farm_id) return;
    setLoading(true);

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('farm_id', profile.farm_id)
      .order('created_at', { ascending: false });

    if (data) setTeam(data);
    setLoading(false);
  };

  const handleCopyLink = () => {
    const link = window.location.origin + '/signup';
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.farm_id || !newUserEmail || !newUserPassword || !newUserFullName) return;

    setCreatingUser(true);
    try {
      const response = await fetch('https://vyqhrmmhimrrmdufnzdn.supabase.co/functions/v1/create-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`
        },
        body: JSON.stringify({
          email: newUserEmail,
          password: newUserPassword,
          full_name: newUserFullName,
          role: newUserRole,
          farm_id: profile.farm_id
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Erro ao criar usuário');
      }

      // Reset form and close modal
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserFullName('');
      setNewUserRole('cowboy');
      setShowCreateModal(false);
      
      // Refresh list
      await fetchTeam();
      alert('Usuário criado com sucesso!');
    } catch (error: any) {
      alert(error.message);
    } finally {
      setCreatingUser(false);
    }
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
        <div style={{ display: 'flex', gap: '12px' }}>
          <div style={{ padding: '12px 24px', background: 'var(--bg-beige-light)', borderRadius: '16px', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '32px', height: '32px', background: 'var(--primary-dark)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
               <UsersIcon size={18} color="var(--primary-neon)" />
            </div>
            <span style={{ fontWeight: '800', color: 'var(--primary-dark)', fontSize: '1rem' }}>{team.length} Colaboradores</span>
          </div>
          <button 
            className="btn-primary" 
            onClick={() => setShowCreateModal(true)}
            style={{ height: '52px' }}
          >
            <Plus size={18} />
            <span>NOVO USUÁRIO</span>
          </button>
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
                           {member.id.substring(0, 8)}...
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
             Para adicionar novos membros à equipe, utilize o botão "Novo Usuário" acima. 
             Os novos colaboradores deverão utilizar o e-mail e senha definidos por você para o registro.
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
                <span>{copied ? 'LINK COPIADO!' : 'COPIAR LINK DE AUTO-CADASTRO'}</span>
              </button>
           </div>
        </div>
      </div>

      {/* Create User Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-box reveal" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '1.2rem', color: 'var(--primary-dark)' }}>Novo Colaborador</h3>
              <button className="menu-toggle" onClick={() => setShowCreateModal(false)}><X size={20} /></button>
            </div>
            
            <form onSubmit={handleCreateUser}>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase' }}>NOME COMPLETO</label>
                <input 
                  type="text" 
                  value={newUserFullName}
                  onChange={(e) => setNewUserFullName(e.target.value)}
                  className="input-field"
                  placeholder="Ex: João da Silva"
                  required
                />
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase' }}>E-MAIL DE ACESSO</label>
                <div style={{ position: 'relative' }}>
                  <Mail size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#999' }} />
                  <input 
                    type="email" 
                    value={newUserEmail}
                    onChange={(e) => setNewUserEmail(e.target.value)}
                    className="input-field"
                    placeholder="email@fazenda.com"
                    style={{ paddingLeft: '40px' }}
                    required
                  />
                </div>
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase' }}>SENHA INICIAL</label>
                <div style={{ position: 'relative' }}>
                  <KeyRound size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#999' }} />
                  <input 
                    type="password" 
                    value={newUserPassword}
                    onChange={(e) => setNewUserPassword(e.target.value)}
                    className="input-field"
                    placeholder="Mínimo 6 caracteres"
                    style={{ paddingLeft: '40px' }}
                    required
                    minLength={6}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '32px' }}>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase' }}>FUNÇÃO / PERMISSÕES</label>
                <select 
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as any)}
                  className="input-field"
                >
                  <option value="admin">Escritório / Admin (Acesso Total)</option>
                  <option value="foreman">Capataz Geral (Gestão de Campo)</option>
                  <option value="supplementer">Logística / Sal (Distribuição)</option>
                  <option value="cowboy">Vaqueiro de Lote (Visualização)</option>
                </select>
              </div>

              <button 
                type="submit" 
                className="btn-primary" 
                style={{ width: '100%', justifyContent: 'center', height: '54px' }}
                disabled={creatingUser}
              >
                {creatingUser ? 'Criando acesso...' : 'CRIAR USUÁRIO E VINCULAR À FAZENDA'}
              </button>
            </form>
          </div>
        </div>
      )}
      
      <style>{`
        .table-row-hover:hover {
          background: #fbfbfc !important;
        }
      `}</style>
    </div>
  );
};

export default Users;