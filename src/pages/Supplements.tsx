import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Supplement, Profile } from '../types';
import { Plus, Trash2, Tag, Info } from 'lucide-react';

interface SupplementsProps {
  profile: Profile | null;
}

const Supplements: React.FC<SupplementsProps> = ({ profile }) => {
  const [supplements, setSupplements] = useState<Supplement[]>([]);
  const [newName, setNewName] = useState('');
  const [newConsumption, setNewConsumption] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile?.farm_id) {
      fetchData();
    }
  }, [profile]);

  const fetchData = async () => {
    if (!profile?.farm_id) return;
    setLoading(true);
    const { data } = await supabase
      .from('supplements')
      .select('*')
      .eq('farm_id', profile.farm_id);
    if (data) setSupplements(data);
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!newName || !newConsumption || !profile?.farm_id) return;
    
    const { error } = await supabase.from('supplements').insert({
      name: newName,
      consumption_g_day: parseFloat(newConsumption),
      farm_id: profile.farm_id
    });

    if (error) alert(error.message);
    else {
      setNewName('');
      setNewConsumption('');
      fetchData();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Excluir suplemento?')) return;
    await supabase.from('supplements').delete().eq('id', id);
    fetchData();
  };

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)' }}>Catalogando nutrição...</div>;

  return (
    <div className="reveal page-container">
      <header className="page-header">
        <h1 className="page-title">Suplementos Nutricionais</h1>
        <p className="page-subtitle">Catálogo de produtos e metas estratégicas de consumo</p>
      </header>

      <div className="grid-container" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        <aside style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <section className="card card-hover">
            <div className="card-header" style={{ marginBottom: '32px' }}>
              <h3 className="text-overline" style={{ color: 'var(--support-green)', display: 'flex', alignItems: 'center', gap: '12px' }}>
                 <Plus size={20} className="text-primary-neon" /> NOVO SUPLEMENTO
              </h3>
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
      </aside>

        <section className="card" style={{ background: 'var(--main-bg)' }}>
          <div className="card-header" style={{ marginBottom: '32px' }}>
            <h3 className="text-overline" style={{ color: 'var(--support-green)' }}>PORTFÓLIO NUTRICIONAL ATIVO</h3>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '20px' }}>
            {supplements.map(s => (
              <div key={s.id} style={{ 
                padding: '24px', 
                borderRadius: '20px', 
                background: 'white',
                border: '1px solid var(--glass-border)',
                position: 'relative',
                transition: 'all 0.3s ease'
              }} className="hover-glow">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
                   <div className="icon-box" style={{ width: '42px', height: '42px', borderRadius: '10px' }}>
                      <Tag size={18} />
                   </div>
                   <h4 style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--primary-dark)' }}>{s.name}</h4>
                </div>
                
                <div>
                   <p className="text-overline" style={{ fontSize: '0.65rem', color: 'var(--support-green)', marginBottom: '4px' }}>META DE INGESTÃO</p>
                   <p style={{ fontSize: '1.6rem', fontWeight: '900', color: 'var(--primary-dark)' }}>
                     {s.consumption_g_day} <span style={{ fontSize: '0.85rem', fontWeight: '500', opacity: 0.5 }}>g/cab/dia</span>
                   </p>
                </div>
                
                <button 
                  onClick={() => handleDelete(s.id)}
                  style={{ 
                    position: 'absolute', top: '20px', right: '20px', background: 'none', border: 'none', 
                    color: 'var(--accent-brown)', cursor: 'pointer', padding: '8px', borderRadius: '50%',
                    transition: 'all 0.2s ease'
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
