import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Profile, Retiro } from '../types';
import { Plus, MapPin, MapPinPlus, Pencil, Trash2, Check, X } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useOfflineData } from '../hooks/useOfflineData';

interface Props {
  profile: Profile | null;
}

const PastureRetirosPage: React.FC<Props> = ({ profile }) => {
  const [newRetiroName, setNewRetiroName] = useState('');
  const [editingRetiroId, setEditingRetiroId] = useState<string | null>(null);
  const [editingRetiroName, setEditingRetiroName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { showToast } = useToast();

  const contextKey =
    profile?.role === 'foreman'
      ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}`
      : profile?.role || 'guest';

  const {
    data: retiros,
    loading: retirosLoading,
    refresh: refreshRetiros,
  } = useOfflineData<Retiro>({
    key: `retiros_${profile?.farm_id}_${contextKey}`,
    tableName: 'retiros',
    filter: (q) => {
      let query = q.eq('farm_id', profile?.farm_id).order('name');
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

  const loading = retirosLoading || isSubmitting;

  const handleCreateRetiro = async () => {
    if (!newRetiroName || !profile?.farm_id) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('retiros')
        .insert([{ farm_id: profile?.farm_id, name: newRetiroName }])
        .select()
        .single();

      if (error) throw error;

      await refreshRetiros();
      setNewRetiroName('');
      showToast('Retiro criado com sucesso', 'success');
    } catch (error) {
      console.error('Error creating retiro:', error);
      showToast('Erro ao criar retiro', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateRetiro = async (id: string) => {
    if (!editingRetiroName) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('retiros').update({ name: editingRetiroName }).eq('id', id);

      if (error) throw error;

      await refreshRetiros();
      setEditingRetiroId(null);
      showToast('Retiro atualizado com sucesso', 'success');
    } catch (error) {
      console.error('Error updating retiro:', error);
      showToast('Erro ao atualizar retiro', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRetiro = async (id: string) => {
    if (
      !confirm(
        'Deseja realmente excluir este retiro (se houver pastos nele, a operação pode falhar ou apagar em cascata)?'
      )
    )
      return;
    const { error } = await supabase.from('retiros').delete().eq('id', id);
    if (error) {
      showToast('Erro ao excluir (Pode haver pastos ligados): ' + error.message, 'error');
    } else {
      await refreshRetiros();
      showToast('Retiro removido.', 'info');
    }
  };

  if (retirosLoading && !retiros.length) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '40vh',
          background: 'var(--main-bg)',
        }}
      >
        Carregando retiros…
      </div>
    );
  }

  return (
    <div className="reveal page-container">
      <header className="page-header">
        <h1 className="page-title">Retiros operacionais</h1>
        <p className="page-subtitle">Cadastre e gerencie os retiros da fazenda antes de vincular pastos</p>
      </header>

      <section className="card card-hover pastures-retiros-card" style={{ maxWidth: 720, margin: '0 auto' }}>
        <div className="card-header pastures-retiro-card-header">
          <h3 className="text-overline pastures-retiro-card-title" style={{ color: 'var(--support-green)' }}>
            RETIROS OPERACIONAIS
          </h3>
        </div>
        <form
          className="pastures-retiro-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleCreateRetiro();
          }}
        >
          <label className="pastures-retiro-input-wrap">
            <span className="sr-only">Nome do novo retiro</span>
            <MapPinPlus size={20} className="pastures-retiro-input-icon" strokeWidth={2} aria-hidden />
            <input
              type="text"
              className="pastures-retiro-input"
              placeholder="Ex: Curral, Retiro Norte..."
              value={newRetiroName}
              onChange={(e) => setNewRetiroName(e.target.value)}
              autoComplete="off"
            />
          </label>
          <button type="submit" className="btn-primary pastures-retiro-add-btn" disabled={loading || !newRetiroName.trim()}>
            <Plus size={20} strokeWidth={2.2} aria-hidden />
            <span className="pastures-retiro-add-label">Adicionar</span>
          </button>
        </form>

        <div className="custom-scrollbar pastures-retiro-list" style={{ maxHeight: 'min(480px, 55vh)', overflowY: 'auto' }}>
          {retiros.map((r) => (
            <div
              key={r.id}
              style={{
                padding: '12px 16px',
                borderRadius: '12px',
                marginBottom: '10px',
                background: 'var(--main-bg)',
                color: 'var(--primary-dark)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '0.95rem',
                minHeight: '52px',
                border: '1px solid var(--glass-border)',
                transition: 'all 0.3s ease',
              }}
              className="hover-glow"
            >
              {editingRetiroId === r.id ? (
                <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                  <input
                    type="text"
                    value={editingRetiroName}
                    onChange={(e) => setEditingRetiroName(e.target.value)}
                    className="input-field"
                    style={{ padding: '4px 8px', fontSize: '0.85rem', color: '#000' }}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => handleUpdateRetiro(r.id)}
                    style={{ color: 'var(--support-green)', background: 'transparent', border: 'none', cursor: 'pointer' }}
                  >
                    <Check size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingRetiroId(null)}
                    style={{ color: 'var(--accent-brown)', background: 'transparent', border: 'none', cursor: 'pointer' }}
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
                    <MapPin size={16} color="var(--support-green)" />
                    <span style={{ fontWeight: '600', color: 'rgba(173, 164, 164, 1)' }}>{r.name}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <Pencil
                      size={14}
                      style={{ cursor: 'pointer', opacity: 0.7 }}
                      onClick={() => {
                        setEditingRetiroId(r.id);
                        setEditingRetiroName(r.name);
                      }}
                    />
                    <Trash2
                      size={14}
                      style={{ cursor: 'pointer', color: 'var(--accent-brown)', opacity: 0.7 }}
                      onClick={() => handleDeleteRetiro(r.id)}
                    />
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default PastureRetirosPage;
