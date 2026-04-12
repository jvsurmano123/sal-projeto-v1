import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Supplement, Profile } from '../types';
import { Plus, Trash2, Tag, Info } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useOfflineData } from '../hooks/useOfflineData';

interface SupplementsProps {
  profile: Profile | null;
}

const Supplements: React.FC<SupplementsProps> = ({ profile }) => {
  const [newName, setNewName] = useState('');
  const [newConsumption, setNewConsumption] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { showToast } = useToast();

  const { 
    data: supplements, 
    loading: supplementsLoading, 
    refresh: refreshSupplements 
  } = useOfflineData<Supplement>({
    key: `supplements_${profile?.farm_id}`,
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', profile?.farm_id).order('name'),
    dependencies: [profile?.farm_id]
  });

  const loading = supplementsLoading || isSubmitting;

  const handleCreate = async () => {
    if (!newName || !newConsumption || !profile?.farm_id) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('supplements').insert({
        name: newName,
        consumption_g_day: parseFloat(newConsumption),
        farm_id: profile.farm_id
      });

      if (error) throw error;
      
      setNewName('');
      setNewConsumption('');
      showToast('Suplemento configurado com sucesso!', 'success');
      await refreshSupplements();
    } catch (error: any) {
      showToast('Erro ao criar suplemento: ' + error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Deseja realmente excluir este suplemento? Esta ação não pode ser desfeita.')) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('supplements').delete().eq('id', id);
      if (error) throw error;
      
      showToast('Suplemento removido do catálogo.', 'info');
      await refreshSupplements();
    } catch (error: any) {
      showToast('Erro ao excluir: ' + error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)' }}>Catalogando nutrição...</div>;

  return (
    <div className="reveal">
      <header className="page-header" style={{ marginBottom: '32px' }}>
        <div className="header-main">
          <h1 className="page-title">Nutrição</h1>
          <p className="page-subtitle">Ecossistema de produtos e metas estratégicas para alta produtividade.</p>
        </div>
      </header>

      <div className="section-grid supplements-layout">
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
             <div style={{ width: '40px', height: '40px', background: 'rgba(118, 171, 61, 0.1)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Plus size={20} color="var(--primary-neon)" />
             </div>
             <h3 style={{ fontSize: '1rem', textTransform: 'uppercase', letterSpacing: '1px' }}>Novo Suplemento</h3>
          </div>
          
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase' }}>IDENTIFICAÇÃO DO PRODUTO</label>
            <input 
              type="text" 
              placeholder="Ex: Fosbovi 20"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="input-field"
            />
          </div>

          <div style={{ marginBottom: '32px' }}>
            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase' }}>CONSUMO (G / CAB / DIA)</label>
            <input 
              type="number" 
              placeholder="Ex: 150"
              value={newConsumption}
              onChange={(e) => setNewConsumption(e.target.value)}
              className="input-field"
            />
          </div>

          <button onClick={handleCreate} className="btn-primary" style={{ width: '100%', justifyContent: 'center', height: '54px' }}>
            <span>CONFIGURAR SUPLEMENTO</span>
          </button>
          
          <div style={{ marginTop: '32px', padding: '20px', background: 'var(--bg-beige-light)', borderRadius: '16px', border: '1px solid var(--glass-border)', display: 'flex', gap: '12px' }}>
             <Info size={18} color="var(--primary-dark)" style={{ flexShrink: 0 }} />
             <p style={{ fontSize: '0.8rem', color: 'var(--support-green)', fontWeight: '500', lineHeight: '1.4' }}>
                O consumo configurado será a base para o cálculo de romaneio de carga semanal.
             </p>
          </div>
        </section>

        <section className="card" style={{ background: 'var(--card-bg)' }}>
          <div className="card-header" style={{ border: 'none', background: 'transparent', padding: '0 0 24px 0' }}>
            <h3 style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px', color: 'var(--support-green-light)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Tag size={16} />
              Portfólio Nutricional Ativo
            </h3>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '20px' }}>
            {supplements.map(s => (
              <div key={s.id} style={{ 
                padding: '24px', 
                borderRadius: '20px', 
                background: 'var(--card-bg)',
                border: '1px solid var(--glass-border)',
                position: 'relative',
                transition: 'var(--transition)',
                boxShadow: '0 4px 12px rgba(0,0,0,0.02)'
              }} className="supp-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
                   <div style={{ width: '42px', height: '42px', background: 'rgba(40,59,47,0.05)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Tag size={18} color="var(--primary-dark)" />
                   </div>
                   <h4 style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--text-primary)' }}>{s.name}</h4>
                </div>
                
                <div>
                   <p style={{ fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>Meta de Ingestão</p>
                   <p style={{ fontSize: '1.6rem', fontWeight: '900', color: 'var(--text-primary)' }}>
                     {s.consumption_g_day} <span style={{ fontSize: '0.85rem', fontWeight: '500', opacity: 0.5 }}>g/cab/dia</span>
                   </p>
                </div>
                
                <button 
                  onClick={() => handleDelete(s.id)}
                  style={{ 
                    position: 'absolute', top: '20px', right: '20px', background: 'none', border: 'none', 
                    color: '#e74c3c', cursor: 'pointer', padding: '8px', borderRadius: '50%',
                    transition: 'var(--transition)'
                  }}
                  title="Remover"
                  className="trash-btn"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
      
      <style>{`
        .supp-card:hover {
          transform: translateY(-4px);
          box-shadow: var(--shadow-md);
          border-color: var(--primary-neon);
        }
        .trash-btn:hover {
          background: #ffeaea;
        }
      `}</style>
    </div>
  );
};

export default Supplements;
