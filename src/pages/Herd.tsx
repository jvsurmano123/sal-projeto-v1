import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Lot, Pasture, Supplement, Profile } from '../types';
import { Plus, Edit2, TrendingUp, X, Filter, Trash2 } from 'lucide-react';

interface HerdProps {
  profile: Profile | null;
}

const Herd: React.FC<HerdProps> = ({ profile }) => {
  const [lots, setLots] = useState<Lot[]>([]);
  const [pastures, setPastures] = useState<Pasture[]>([]);
  const [supplements, setSupplements] = useState<Supplement[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLot, setEditingLot] = useState<Partial<Lot> | null>(null);

  useEffect(() => {
    if (profile?.farm_id) {
      fetchData();
    }
  }, [profile]);

  const fetchData = async () => {
    if (!profile?.farm_id) return;
    setLoading(true);
    
    const { data: lotData } = await supabase.from('lots').select(`
      *,
      pastures(name),
      supplements(name, consumption_g_day)
    `).eq('farm_id', profile.farm_id);
    
    const { data: pastureData } = await supabase
      .from('pastures')
      .select('*, retiros!inner(*)')
      .eq('retiros.farm_id', profile.farm_id);
      
    const { data: supplementData } = await supabase
      .from('supplements')
      .select('*')
      .eq('farm_id', profile.farm_id);

    if (lotData) setLots(lotData);
    if (pastureData) setPastures(pastureData);
    if (supplementData) setSupplements(supplementData);
    setLoading(false);
  };

  const calculateWeekly = (count: number, consumption: number) => {
    return ((count * consumption * 7) / 1000).toFixed(1);
  };

  const handleSaveLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLot?.name || !profile?.farm_id) return;

    const lotData = {
      ...editingLot,
      farm_id: profile.farm_id,
    };

    if (editingLot.id) {
      await supabase.from('lots').update(lotData).eq('id', editingLot.id);
    } else {
      await supabase.from('lots').insert(lotData);
    }

    setIsModalOpen(false);
    setEditingLot(null);
    fetchData();
  };

  const handleDeleteLot = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja excluir este lote?')) return;
    setLoading(true);
    const { error } = await supabase.from('lots').delete().eq('id', id);
    if (error) alert(error.message);
    fetchData();
  };

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)' }}>Carregando dados da pecuária...</div>;

  return (
    <div className="reveal" style={{ maxWidth: '100%', margin: '0 auto', padding: '0 20px' }}>
      <header style={{ marginBottom: '48px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '2.5rem', marginBottom: '8px' }}>Gestão de Lotes</h1>
          <p style={{ color: 'var(--support-green)', fontSize: '1.1rem', fontWeight: '500' }}>Monitoramento de cabeças, lotação e nutrição</p>
        </div>
        <button className="btn-primary" onClick={() => { setEditingLot({}); setIsModalOpen(true); }} style={{ height: '54px' }}>
          <Plus size={20} />
          <span>REGISTRAR NOVO LOTE</span>
        </button>
      </header>

      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        <div style={{ padding: '24px 32px', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fcfbf9' }}>
           <h3 style={{ fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--support-green)' }}>Inventário de Lotes Ativos</h3>
           <div style={{ display: 'flex', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: '700', color: 'var(--primary-dark)', padding: '8px 16px', background: 'white', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
                 <Filter size={14} />
                 <span>FILTRAR RETIRO</span>
              </div>
           </div>
        </div>
        
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: '#fcfbf9' }}>
                <th style={{ padding: '20px 32px', fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px' }}>LOTE / IDENTIFICAÇÃO</th>
                <th style={{ padding: '20px 32px', fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px' }}>LOCALIZAÇÃO (PASTO)</th>
                <th style={{ padding: '20px 32px', fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px' }}>POPULAÇÃO</th>
                <th style={{ padding: '20px 32px', fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px' }}>ESTRATÉGIA NUTRICIONAL</th>
                <th style={{ padding: '20px 32px', fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px' }}>DEMANDA (7D)</th>
                <th style={{ padding: '20px 32px', fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px', textAlign: 'right' }}>AÇÕES</th>
              </tr>
            </thead>
            <tbody>
              {lots.map(lot => {
                const suppl = lot.supplement_id ? supplements.find(s => s.id === lot.supplement_id) : null;
                const weekly = calculateWeekly(lot.animal_count, suppl?.consumption_g_day || 0);
                
                return (
                  <tr key={lot.id} style={{ borderBottom: '1px solid var(--glass-border)', transition: 'var(--transition)' }} className="table-row-hover">
                    <td style={{ padding: '24px 32px' }}>
                       <span style={{ fontWeight: '800', fontSize: '1rem', color: 'var(--primary-dark)' }}>{lot.name}</span>
                    </td>
                    <td style={{ padding: '24px 32px' }}>
                       <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--primary-neon)' }}></div>
                          <span style={{ fontWeight: '600', color: 'var(--primary-dark)' }}>{(lot as any).pastures?.name || '---'}</span>
                       </div>
                    </td>
                    <td style={{ padding: '24px 32px' }}>
                       <span style={{ fontWeight: '700', color: 'var(--primary-dark)' }}>{lot.animal_count} <small style={{ fontWeight: '400', opacity: 0.6 }}>cab</small></span>
                    </td>
                    <td style={{ padding: '24px 32px' }}>
                       <span style={{ padding: '6px 12px', background: 'var(--bg-beige-light)', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '700', color: 'var(--primary-dark)', border: '1px solid var(--glass-border)' }}>
                          {(lot as any).supplements?.name || 'Não definido'}
                       </span>
                    </td>
                    <td style={{ padding: '24px 32px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-brown)', fontWeight: '800' }}>
                        <TrendingUp size={16} />
                        {weekly} kg
                      </div>
                    </td>
                    <td style={{ padding: '24px 32px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        <button 
                          onClick={() => { setEditingLot(lot); setIsModalOpen(true); }}
                          style={{ background: 'var(--bg-beige-light)', border: '1px solid var(--glass-border)', color: 'var(--primary-dark)', cursor: 'pointer', padding: '10px', borderRadius: '12px', transition: 'var(--transition)' }}
                          className="action-btn"
                          title="Editar"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button 
                          onClick={() => handleDeleteLot(lot.id)}
                          style={{ background: 'var(--bg-beige-light)', border: '1px solid var(--glass-border)', color: 'var(--accent-brown)', cursor: 'pointer', padding: '10px', borderRadius: '12px', transition: 'var(--transition)' }}
                          className="action-btn-danger"
                          title="Excluir"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div style={{ 
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
          background: 'rgba(40, 59, 47, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', 
          alignItems: 'center', justifyContent: 'center', zIndex: 1000 
        }}>
          <form className="card reveal" style={{ width: '500px', position: 'relative' }} onSubmit={handleSaveLot}>
            <button type="button" onClick={() => setIsModalOpen(false)} style={{ position: 'absolute', top: '24px', right: '24px', background: 'none', border: 'none', cursor: 'pointer', color: '#999' }}>
               <X size={24} />
            </button>
            <h3 style={{ marginBottom: '32px', fontSize: '1.4rem' }}>{editingLot?.id ? 'Ajustar Parâmetros do Lote' : 'Novo Registro de Lote'}</h3>
            
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase' }}>IDENTIFICAÇÃO DO LOTE</label>
              <input 
                type="text" 
                value={editingLot?.name || ''}
                onChange={e => setEditingLot({...editingLot, name: e.target.value})}
                className="input-field"
                placeholder="Ex: Lote 01 - Novilhas"
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase' }}>QUANTIDADE (CABEÇAS)</label>
                <input 
                  type="number" 
                  value={editingLot?.animal_count || 0}
                  onChange={e => setEditingLot({...editingLot, animal_count: parseInt(e.target.value)})}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase' }}>LOCALIZAÇÃO (PASTO)</label>
                <select 
                  value={editingLot?.pasture_id || ''}
                  onChange={e => setEditingLot({...editingLot, pasture_id: e.target.value})}
                  className="input-field"
                >
                  <option value="">Selecionar Pasto...</option>
                  {pastures.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </div>

            <div style={{ marginBottom: '32px' }}>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase' }}>SUPLEMENTO APLICADO</label>
              <select 
                value={editingLot?.supplement_id || ''}
                onChange={e => setEditingLot({...editingLot, supplement_id: e.target.value})}
                className="input-field"
              >
                <option value="">Selecionar Suplemento...</option>
                {supplements.map(s => <option key={s.id} value={s.id}>{s.name} ({s.consumption_g_day}g/dia)</option>)}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '16px' }}>
              <button type="button" onClick={() => setIsModalOpen(false)} style={{ flex: 1, padding: '14px', borderRadius: '12px', border: '1px solid var(--glass-border)', background: 'none', fontWeight: '700', cursor: 'pointer' }}>CANCELAR</button>
              <button type="submit" className="btn-primary" style={{ flex: 2, justifyContent: 'center' }}>SALVAR ALTERAÇÕES</button>
            </div>
          </form>
        </div>
      )}
      
      <style>{`
        .table-row-hover:hover {
          background: #fbfbfc !important;
        }
        .action-btn-danger:hover {
          background: var(--accent-brown) !important;
          color: white !important;
          border-color: var(--accent-brown) !important;
        }
      `}</style>
    </div>
  );
};

export default Herd;
