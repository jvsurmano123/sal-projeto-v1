import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Lot, Pasture, Supplement, Profile } from '../types';
import { Trash2, Plus, X, Package, Activity, MapPin, Droplet, Check, Edit2, TrendingUp, Filter } from 'lucide-react';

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

  // Calculate total animals
  const totalAnimals = lots.reduce((acc, curr) => acc + curr.animal_count, 0);

  // Calculate average daily consumption per animal (in kg)
  const avgConsumptionPerAnimal = totalAnimals > 0 
    ? lots.reduce((acc, curr) => {
        const s = supplements.find(sup => sup.id === curr.supplement_id);
        return acc + (curr.animal_count * (s?.consumption_g_day || 0));
      }, 0) / totalAnimals / 1000
    : 0;

  // Calculate total daily consumption (in kg)
  const totalDailyConsumption = lots.reduce((acc, curr) => {
    const s = supplements.find(sup => sup.id === curr.supplement_id);
    return acc + (curr.animal_count * (s?.consumption_g_day || 0) / 1000);
  }, 0);

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)' }}>Carregando dados da pecuária...</div>;

  return (
    <div className="reveal page-container">
      <header className="page-header">
        <div>
          <h1 className="page-title">Gestão de Lotes</h1>
          <p className="page-subtitle">Monitoramento de animais, lotação por pasto e nutrição operacional.</p>
        </div>
        <button className="btn-primary" onClick={() => { setEditingLot({}); setIsModalOpen(true); }}>
          <Plus size={20} />
          <span>REGISTRAR NOVO LOTE</span>
        </button>
      </header>

      <div className="section-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '32px' }}>
        <div className="card">
          <div className="stat-label">TOTAL DE ANIMAIS</div>
          <div className="stat-value">
            {totalAnimals}
            <span>CAB</span>
          </div>
          <div className="stat-description text-overline" style={{ color: 'var(--support-green-light)' }}>
             <TrendingUp size={14} /> EM {lots.length} LOTES ATIVOS
          </div>
        </div>
        <div className="card">
          <div className="stat-label">CONSUMO MÉDIO/ANIMAL</div>
          <div className="stat-value">
            {avgConsumptionPerAnimal.toFixed(2)}
            <span>KG/DIA</span>
          </div>
          <div className="stat-description text-overline" style={{ color: 'var(--support-green-light)' }}>
             <Activity size={14} /> POR CABEÇA
          </div>
        </div>
        <div className="card">
          <div className="stat-label">CONSUMO TOTAL DIÁRIO</div>
          <div className="stat-value">
            {totalDailyConsumption.toFixed(0)}
            <span>KG/DIA</span>
          </div>
          <div className="stat-description text-overline" style={{ color: 'var(--support-green-light)' }}>
             <Droplet size={14} /> SUPLEMENTAÇÃO ATIVA
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        <div style={{ padding: '24px 32px', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--white)' }}>
           <div>
             <h3 className="text-overline" style={{ margin: 0 }}>INVENTÁRIO DE LOTES</h3>
             <p style={{ fontSize: '0.8rem', color: '#999', margin: 0 }}>Listagem detalhada por pasto e categoria</p>
           </div>
           <button className="btn-secondary" style={{ padding: '8px 16px', fontSize: '0.75rem' }}>
              <Filter size={14} /> FILTRAR RETIRO
           </button>
        </div>
        
        <div className="custom-scrollbar" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '900px' }}>
            <thead>
              <tr style={{ background: 'var(--main-bg)' }}>
                <th style={{ padding: '18px 32px' }} className="text-overline">LOTE / IDENTIFICAÇÃO</th>
                <th style={{ padding: '18px 32px' }} className="text-overline">LOCALIZAÇÃO</th>
                <th style={{ padding: '18px 32px' }} className="text-overline">POPULAÇÃO</th>
                <th style={{ padding: '18px 32px' }} className="text-overline">ESTRATÉGIA</th>
                <th style={{ padding: '18px 32px' }} className="text-overline">DEMANDA (7D)</th>
                <th style={{ padding: '18px 32px', textAlign: 'right' }} className="text-overline">AÇÕES</th>
              </tr>
            </thead>
            <tbody>
              {lots.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '60px', textAlign: 'center', color: '#999' }}>
                    <Package size={40} style={{ opacity: 0.2, marginBottom: '16px' }} />
                    <p>Nenhum lote registrado. Clique em "Registrar Novo Lote" para começar.</p>
                  </td>
                </tr>
              ) : (
              lots.map(lot => {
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
              })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-box reveal" onClick={e => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--primary-dark)', margin: 0, letterSpacing: '-0.02em' }}>
                  {editingLot?.id ? 'AJUSTAR LOTE' : 'NOVO LOTE'}
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--support-green-light)', margin: '4px 0 0 0', fontWeight: 500 }}>
                  {editingLot?.id ? 'Atualize as métricas do rebanho' : 'Cadastre um novo agrupamento de animais'}
                </p>
              </div>
              <button type="button" onClick={() => setIsModalOpen(false)} className="menu-toggle" style={{ background: 'var(--main-bg)', borderRadius: '50%' }}>
                 <X size={20} />
              </button>
            </div>
            
            <div className="modal-divider" />
            
            <form onSubmit={handleSaveLot}>
              <div style={{ marginBottom: '24px' }}>
                <label className="text-overline" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <Package size={14} className="text-primary-neon" /> IDENTIFICAÇÃO DO LOTE
                </label>
                <input 
                  type="text" 
                  value={editingLot?.name || ''}
                  onChange={e => setEditingLot({...editingLot, name: e.target.value})}
                  className="input-field pill"
                  placeholder="Ex: Lote 01 - Novilhas"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>
                <div style={{ background: 'var(--main-bg)', padding: '16px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--glass-border)' }}>
                  <label className="text-overline" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <Activity size={14} className="text-primary-neon" /> QUANTIDADE
                  </label>
                  <input 
                    type="number" 
                    value={editingLot?.animal_count || 0}
                    onChange={e => setEditingLot({...editingLot, animal_count: parseInt(e.target.value)})}
                    className="input-field pill"
                    style={{ background: 'var(--white)' }}
                    required
                  />
                </div>
                <div style={{ background: 'var(--main-bg)', padding: '16px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--glass-border)' }}>
                  <label className="text-overline" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <MapPin size={14} className="text-primary-neon" /> LOCALIZAÇÃO
                  </label>
                  <select 
                    value={editingLot?.pasture_id || ''}
                    onChange={e => setEditingLot({...editingLot, pasture_id: e.target.value})}
                    className="input-field pill"
                    style={{ background: 'var(--white)' }}
                  >
                    <option value="">Pasto...</option>
                    {pastures.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: '40px' }}>
                <label className="text-overline" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <Droplet size={14} className="text-primary-neon" /> SUPLEMENTO / NUTRIÇÃO
                </label>
                <select 
                  value={editingLot?.supplement_id || ''}
                  onChange={e => setEditingLot({...editingLot, supplement_id: e.target.value})}
                  className="input-field pill"
                >
                  <option value="">Selecione o Suplemento...</option>
                  {supplements.map(s => <option key={s.id} value={s.id}>{s.name} ({s.consumption_g_day}g/dia)</option>)}
                </select>
              </div>

              <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '18px', borderRadius: '99px', fontSize: '0.9rem' }}>
                <Check size={20} />
                {editingLot?.id ? 'ATUALIZAR DADOS' : 'CONFIRMAR E CRIAR LOTE'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Herd;