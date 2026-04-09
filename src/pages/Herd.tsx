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
    <div className="reveal">
      <header className="page-header">
        <div>
          <h1 className="page-title">Gestão de Lotes</h1>
          <p className="page-subtitle">Monitoramento de cabeças, lotação e nutrição estratégica.</p>
        </div>
        <button className="btn-primary" onClick={() => { setEditingLot({}); setIsModalOpen(true); }} style={{ height: 'fit-content' }}>
          <Plus size={20} />
          <span>REGISTRAR NOVO LOTE</span>
        </button>
      </header>

      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
           <h3 className="text-overline" style={{ color: 'var(--support-green-light)', margin: 0, fontSize: '0.65rem' }}>INVENTÁRIO DE LOTES ATIVOS</h3>
           <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn-secondary" style={{ padding: '8px 16px', fontSize: '0.75rem', gap: '8px' }}>
                 <Filter size={14} />
                 Filtrar Retiro
              </button>
           </div>
        </div>
        
        <div className="custom-scrollbar" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '800px' }}>
            <thead>
              <tr style={{ background: 'var(--main-bg)' }}>
                <th style={{ padding: '16px 24px' }} className="text-overline">LOTE / IDENTIFICAÇÃO</th>
                <th style={{ padding: '16px 24px' }} className="text-overline">LOCALIZAÇÃO (PASTO)</th>
                <th style={{ padding: '16px 24px' }} className="text-overline">POPULAÇÃO</th>
                <th style={{ padding: '16px 24px' }} className="text-overline">ESTRATÉGIA</th>
                <th style={{ padding: '16px 24px' }} className="text-overline">DEMANDA (7D)</th>
                <th style={{ padding: '16px 24px', textAlign: 'right' }} className="text-overline">AÇÕES</th>
              </tr>
            </thead>
            <tbody>
              {lots.map(lot => {
                const suppl = lot.supplement_id ? supplements.find(s => s.id === lot.supplement_id) : null;
                const weekly = calculateWeekly(lot.animal_count, suppl?.consumption_g_day || 0);
                
                return (
                  <tr key={lot.id} style={{ borderBottom: '1px solid var(--glass-border)' }} className="table-row-hover">
                    <td style={{ padding: '20px 24px' }}>
                       <span style={{ fontWeight: '800', fontSize: '0.95rem', color: 'var(--primary-dark)' }}>{lot.name}</span>
                    </td>
                    <td style={{ padding: '20px 24px' }}>
                       <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--primary-neon)' }}></div>
                          <span style={{ fontWeight: '600', color: 'var(--primary-dark)', fontSize: '0.9rem' }}>{(lot as any).pastures?.name || '---'}</span>
                       </div>
                    </td>
                    <td style={{ padding: '20px 24px' }}>
                       <span style={{ fontWeight: '700', color: 'var(--primary-dark)', fontSize: '0.9rem' }}>{lot.animal_count} <small style={{ fontWeight: '400', opacity: 0.6 }}>cab</small></span>
                    </td>
                    <td style={{ padding: '20px 24px' }}>
                       <span style={{ padding: '4px 10px', background: 'var(--bg-beige-light)', borderRadius: '20px', fontSize: '0.75rem', fontWeight: '700', color: 'var(--primary-dark)', border: '1px solid var(--glass-border)' }}>
                          {(lot as any).supplements?.name || 'Não definido'}
                       </span>
                    </td>
                    <td style={{ padding: '20px 24px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-brown)', fontWeight: '800', fontSize: '0.9rem' }}>
                        <TrendingUp size={14} />
                        {weekly} kg
                      </div>
                    </td>
                    <td style={{ padding: '20px 24px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        <button 
                          onClick={() => { setEditingLot(lot); setIsModalOpen(true); }}
                          className="btn-secondary"
                          style={{ padding: '8px', borderRadius: '10px' }}
                          title="Editar"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={() => handleDeleteLot(lot.id)}
                          className="btn-secondary"
                          style={{ padding: '8px', borderRadius: '10px', color: 'var(--accent-brown)' }}
                          title="Excluir"
                        >
                          <Trash2 size={16} />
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
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <form className="modal-box reveal" onSubmit={handleSaveLot} onClick={e => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '1.1rem' }}>{editingLot?.id ? 'Ajustar Lote' : 'Novo Lote'}</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="menu-toggle">
                 <X size={20} />
              </button>
            </div>
            
            <div style={{ marginBottom: '18px' }}>
              <label className="text-overline" style={{ display: 'block', marginBottom: '8px' }}>IDENTIFICAÇÃO DO LOTE</label>
              <input 
                type="text" 
                value={editingLot?.name || ''}
                onChange={e => setEditingLot({...editingLot, name: e.target.value})}
                className="input-field"
                placeholder="Ex: Lote 01 - Novilhas"
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
              <div>
                <label className="text-overline" style={{ display: 'block', marginBottom: '8px' }}>QUANTIDADE (CAB)</label>
                <input 
                  type="number" 
                  value={editingLot?.animal_count || 0}
                  onChange={e => setEditingLot({...editingLot, animal_count: parseInt(e.target.value)})}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="text-overline" style={{ display: 'block', marginBottom: '8px' }}>LOCALIZAÇÃO (PASTO)</label>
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
              <label className="text-overline" style={{ display: 'block', marginBottom: '8px' }}>SUPLEMENTO APLICADO</label>
              <select 
                value={editingLot?.supplement_id || ''}
                onChange={e => setEditingLot({...editingLot, supplement_id: e.target.value})}
                className="input-field"
              >
                <option value="">Selecionar Suplemento...</option>
                {supplements.map(s => <option key={s.id} value={s.id}>{s.name} ({s.consumption_g_day}g/dia)</option>)}
              </select>
            </div>

            <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>SALVAR ALTERAÇÕES</button>
          </form>
        </div>
      )}
    </div>
  );
};

export default Herd;
