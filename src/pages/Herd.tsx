import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Lot, Pasture, Supplement, Profile, Retiro } from '../types';
import { Trash2, Plus, X, Package, Activity, MapPin, Droplet, Check, Edit2, TrendingUp, Filter } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useOfflineData } from '../hooks/useOfflineData';

interface HerdProps {
  profile: Profile | null;
}

const Herd: React.FC<HerdProps> = ({ profile }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { showToast } = useToast();
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [editingLot, setEditingLot] = useState<Partial<Lot> | null>(null);
  const [bulkLots, setBulkLots] = useState<Partial<Lot>[]>([{ name: '', animal_count: 0, pasture_id: '', supplement_id: '' }]);
  const [pastureSearch, setPastureSearch] = useState('');
  const [isPastureDropdownOpen, setIsPastureDropdownOpen] = useState(false);
  const [selectedRetiroId, setSelectedRetiroId] = useState<string>('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  
  // Chave de contexto para particionamento de cache offline
  const contextKey = profile?.role === 'foreman' 
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}` 
    : (profile?.role || 'guest');

  const { 
    data: lots, 
    loading: lotsLoading, 
    refresh: refreshLots 
  } = useOfflineData<Lot>({
    key: `lots_${profile?.farm_id}_${contextKey}`,
    tableName: 'lots',
    select: '*, pastures(name, retiro_id), supplements(name, consumption_g_day)',
    filter: (q) => {
      let query = q.eq('farm_id', profile?.farm_id).order('name');
      // RLS já filtra por retiro
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id
  });

  const { 
    data: retiros,
    loading: retirosLoading
  } = useOfflineData<Retiro>({
    key: `retiros_${profile?.farm_id}`,
    tableName: 'retiros',
    filter: (q) => q.eq('farm_id', profile?.farm_id).order('name'),
    dependencies: [profile?.farm_id],
    enabled: !!profile?.farm_id && profile?.role === 'admin'
  });

  const { 
    data: pastures, 
    loading: pasturesLoading
  } = useOfflineData<Pasture>({
    key: `pastures_${profile?.farm_id}_${contextKey}`,
    tableName: 'pastures',
    select: '*, retiros!inner(*)',
    filter: (q) => {
      let query = q.select('*, retiros!inner(*)').eq('retiros.farm_id', profile?.farm_id).order('name');
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('retiro_id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id
  });

  const { 
    data: supplements, 
    loading: supplementsLoading
  } = useOfflineData<Supplement>({
    key: `supplements_${profile?.farm_id}`,
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', profile?.farm_id).order('name'),
    dependencies: [profile?.farm_id],
    enabled: !!profile?.farm_id
  });

  const isLoading = lotsLoading || pasturesLoading || supplementsLoading || (profile?.role === 'admin' && retirosLoading);
  const loading = isLoading || isSubmitting;

  const calculateWeekly = (count: number, consumption: number) => {
    return ((count * consumption * 7) / 1000).toFixed(1);
  };

  const handleSaveLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLot?.name || !profile?.farm_id) return;

    // Strip joined objects like 'pastures' and 'supplements' before update/insert
    const { pastures: _, supplements: __, ...cleanLotData } = editingLot as any;
    const lotData = {
      ...cleanLotData,
      pasture_id: cleanLotData.pasture_id === "" ? null : cleanLotData.pasture_id,
      supplement_id: cleanLotData.supplement_id === "" ? null : cleanLotData.supplement_id,
      farm_id: profile.farm_id,
    };

    setIsSubmitting(true);
    let error;
    try {
      if (editingLot.id) {
        const { error: err } = await supabase.from('lots').update(lotData).eq('id', editingLot.id);
        error = err;
      } else {
        const { error: err } = await supabase.from('lots').insert(lotData);
        error = err;
      }

      if (error) throw error;
      
      showToast(editingLot.id ? 'Lote atualizado.' : 'Lote criado com sucesso!', 'success');
      setIsModalOpen(false);
      setEditingLot(null);
      await refreshLots();
    } catch (error: any) {
      showToast('Erro ao salvar lote: ' + error.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveBulkLots = async () => {
    if (!profile?.farm_id) return;
    
    const validLots = bulkLots.filter(l => l.name && l.pasture_id && l.animal_count && l.animal_count > 0);
    if (validLots.length === 0) {
      showToast('Preencha os dados básicos (Nome, Pasto e Qtd) de pelo menos um lote.', 'info');
      return;
    }

    setIsSubmitting(true);
    const lotsToInsert = validLots.map(l => ({
      ...l,
      pasture_id: l.pasture_id === "" ? null : l.pasture_id,
      supplement_id: l.supplement_id === "" ? null : l.supplement_id,
      farm_id: profile.farm_id
    }));

    const { error } = await supabase.from('lots').insert(lotsToInsert);
    
    if (error) {
      showToast('Erro ao salvar lotes: ' + error.message, 'error');
    } else {
      setIsBulkModalOpen(false);
      setBulkLots([{ name: '', animal_count: 0, pasture_id: '', supplement_id: '' }]);
      showToast('Lotes criados em massa!', 'success');
      await refreshLots();
    }
    setIsSubmitting(false);
  };

  const handleDeleteLot = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja excluir este lote?')) return;
    setIsSubmitting(true);
    const { error } = await supabase.from('lots').delete().eq('id', id);
    if (error) {
       showToast('Erro ao excluir: ' + error.message, 'error');
    } else {
       showToast('Lote removido do rebanho.', 'info');
       await refreshLots();
    }
    setIsSubmitting(false);
  };

  // Filter lots by selected retiro
  const filteredLots = lots.filter(lot => {
    // Filtro por Retiro
    if (selectedRetiroId) {
      const pasture = pastures.find(p => p.id === lot.pasture_id);
      if (pasture?.retiro_id !== selectedRetiroId) return false;
    }

    // Filtro por Data de Criação
    if (lot.created_at) {
      const lotDate = new Date(lot.created_at);
      lotDate.setHours(0, 0, 0, 0);

      if (filterStartDate) {
        const start = new Date(filterStartDate);
        start.setHours(0, 0, 0, 0);
        if (lotDate < start) return false;
      }

      if (filterEndDate) {
        const end = new Date(filterEndDate);
        end.setHours(0, 0, 0, 0);
        if (lotDate > end) return false;
      }
    }

    return true;
  });

  // Calculate total animals based on filtered lots
  const totalAnimals = filteredLots.reduce((acc, curr) => acc + curr.animal_count, 0);

  // Calculate average daily consumption per animal (in kg)
  const avgConsumptionPerAnimal = totalAnimals > 0 
    ? filteredLots.reduce((acc, curr) => {
        const s = supplements.find(sup => sup.id === curr.supplement_id);
        return acc + (curr.animal_count * (s?.consumption_g_day || 0));
      }, 0) / totalAnimals / 1000
    : 0;

  // Calculate total daily consumption (in kg)
  const totalDailyConsumption = filteredLots.reduce((acc, curr) => {
    const s = supplements.find(sup => sup.id === curr.supplement_id);
    return acc + (curr.animal_count * (s?.consumption_g_day || 0) / 1000);
  }, 0);

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)' }}>Carregando dados da pecuária...</div>;

  return (
    <div className="reveal page-container">
      <header className="page-header">
        <div className="header-main">
          <h1 className="page-title">Gestão de Lotes</h1>
          <p className="page-subtitle">Monitoramento de animais, lotação por pasto e nutrição operacional.</p>
        </div>
        <div className="header-actions" style={{ 
          display: 'grid', 
          gridTemplateColumns: '1fr 1fr', 
          gap: '12px',
          width: '100%',
          maxWidth: '400px'
        }}>
          <button className="btn-secondary" onClick={() => setIsBulkModalOpen(true)} style={{ 
            width: '100%',
            padding: '10px 12px',
            fontSize: '0.8rem'
          }}>
            <Activity size={16} />
            <span>MASSA</span>
          </button>
          <button className="btn-primary" onClick={() => { setEditingLot({}); setIsModalOpen(true); }} style={{ 
            width: '100%',
            padding: '10px 12px',
            fontSize: '0.8rem'
          }}>
            <Plus size={16} />
            <span>NOVO LOTE</span>
          </button>
        </div>
      </header>

      <div className="grid-responsive" style={{ marginBottom: '32px', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        <div className="card">
          <div className="stat-label">TOTAL DE ANIMAIS</div>
          <div className="stat-value">
            {totalAnimals}
            <span>CAB</span>
          </div>
          <div className="stat-description text-overline" style={{ color: 'var(--text-secondary)' }}>
             <TrendingUp size={14} /> EM {lots.length} LOTES ATIVOS
          </div>
        </div>
        <div className="card">
          <div className="stat-label">CONSUMO MÉDIO/ANIMAL</div>
          <div className="stat-value">
            {avgConsumptionPerAnimal.toFixed(2)}
            <span>KG/DIA</span>
          </div>
          <div className="stat-description text-overline" style={{ color: 'var(--text-secondary)' }}>
             <Activity size={14} /> POR CABEÇA
          </div>
        </div>
        <div className="card">
          <div className="stat-label">CONSUMO TOTAL DIÁRIO</div>
          <div className="stat-value">
            {totalDailyConsumption.toFixed(0)}
            <span>KG/DIA</span>
          </div>
          <div className="stat-description text-overline" style={{ color: 'var(--text-secondary)' }}>
             <Droplet size={14} /> SUPLEMENTAÇÃO ATIVA
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: '0', overflow: 'visible' }}>
        <div className="card-header responsive-header">
           <div>
             <h3 className="text-overline" style={{ margin: 0 }}>INVENTÁRIO DE LOTES</h3>
             <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary, #999)', margin: 0 }}>Listagem detalhada por pasto e categoria</p>
           </div>
           
           <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
             {showFilters && (
                <div className="reveal" style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  {profile?.role === 'admin' && (
                    <select 
                      className="input-field pill"
                      style={{ padding: '4px 12px', fontSize: '0.75rem', width: 'auto', minWidth: '160px', background: 'var(--main-bg)' }}
                      value={selectedRetiroId}
                      onChange={e => setSelectedRetiroId(e.target.value)}
                    >
                      <option value="">Todos os Retiros</option>
                      {retiros.map(r => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                  )}
                  
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                    <input 
                      type="date"
                      className="input-field pill"
                      style={{ padding: '4px 8px', fontSize: '0.75rem', width: 'auto', background: 'var(--main-bg)' }}
                      value={filterStartDate}
                      onChange={e => setFilterStartDate(e.target.value)}
                      placeholder="De"
                    />
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>até</span>
                    <input 
                      type="date"
                      className="input-field pill"
                      style={{ padding: '4px 8px', fontSize: '0.75rem', width: 'auto', background: 'var(--main-bg)' }}
                      value={filterEndDate}
                      onChange={e => setFilterEndDate(e.target.value)}
                      placeholder="Até"
                    />
                  </div>
                </div>
              )}

             <button 
               className={`btn-secondary ${showFilters ? 'active' : ''}`} 
               onClick={() => setShowFilters(!showFilters)}
               style={{ 
                 padding: '8px 16px', 
                 fontSize: '0.75rem',
                 borderColor: showFilters ? 'var(--primary-neon)' : undefined,
                 color: showFilters ? 'var(--primary-neon)' : undefined
               }}
             >
                <Filter size={14} /> FILTRAR
             </button>
           </div>
        </div>
        
        <div className="herd-lots-card-grid">
          {filteredLots.length === 0 ? (
            <div
              className="herd-lots-card-grid__empty"
              style={{ padding: '60px 24px', textAlign: 'center', color: 'var(--text-secondary, #999)' }}
            >
              <Package size={40} style={{ opacity: 0.2, marginBottom: '16px' }} />
              <p style={{ margin: 0 }}>Nenhum lote registrado para os filtros selecionados.</p>
            </div>
          ) : (
            filteredLots.map(lot => {
              const suppl = lot.supplement_id ? supplements.find(s => s.id === lot.supplement_id) : null;
              const weekly = calculateWeekly(lot.animal_count, suppl?.consumption_g_day || 0);
              
              return (
                <article key={lot.id} className="herd-lot-card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 12,
                      marginBottom: 14,
                    }}
                  >
                    <h4 style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.3, wordBreak: 'break-word' }}>
                      {lot.name}
                    </h4>
                    <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                      <button 
                        type="button"
                        onClick={() => { setEditingLot(lot); setIsModalOpen(true); }}
                        className="btn-secondary"
                        style={{ padding: '8px', borderRadius: '10px' }}
                        title="Editar"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        type="button"
                        onClick={() => handleDeleteLot(lot.id)}
                        className="btn-secondary"
                        style={{ padding: '8px', borderRadius: '10px', color: 'var(--accent-brown)' }}
                        title="Excluir"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                  <dl
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '12px 14px',
                      margin: 0,
                      fontSize: '0.8rem',
                    }}
                  >
                    <div style={{ gridColumn: '1 / -1' }}>
                      <dt className="text-overline" style={{ color: 'var(--text-secondary)', marginBottom: 6, fontSize: '0.65rem', letterSpacing: '0.06em' }}>
                        Localização
                      </dt>
                      <dd style={{ margin: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--primary-neon)', flexShrink: 0 }} />
                          <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9rem' }}>{(lot as any).pastures?.name || '---'}</span>
                        </div>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-overline" style={{ color: 'var(--text-secondary)', marginBottom: 6, fontSize: '0.65rem', letterSpacing: '0.06em' }}>
                        Pop.
                      </dt>
                      <dd style={{ margin: 0, fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                        {lot.animal_count} <span style={{ fontWeight: 400, opacity: 0.6 }}>cab</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-overline" style={{ color: 'var(--text-secondary)', marginBottom: 6, fontSize: '0.65rem', letterSpacing: '0.06em' }}>
                        Criado em
                      </dt>
                      <dd style={{ margin: 0, fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                        {lot.created_at ? new Date(lot.created_at).toLocaleDateString('pt-BR') : '---'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-overline" style={{ color: 'var(--text-secondary)', marginBottom: 6, fontSize: '0.65rem', letterSpacing: '0.06em' }}>
                        Demanda (7d)
                      </dt>
                      <dd style={{ margin: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-brown)', fontWeight: 800, fontSize: '0.9rem' }}>
                          <TrendingUp size={14} aria-hidden />
                          {weekly} kg
                        </div>
                      </dd>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <dt className="text-overline" style={{ color: 'var(--text-secondary)', marginBottom: 6, fontSize: '0.65rem', letterSpacing: '0.06em' }}>
                        Estratégia
                      </dt>
                      <dd style={{ margin: 0 }}>
                        <span style={{ padding: '4px 10px', background: 'var(--bg-beige-light)', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', border: '1px solid var(--glass-border)', display: 'inline-block' }}>
                          {(lot as any).supplements?.name || 'Não definido'}
                        </span>
                      </dd>
                    </div>
                  </dl>
                </article>
              );
            })
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-box reveal" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em' }}>
                  {editingLot?.id ? 'AJUSTAR LOTE' : 'NOVO LOTE'}
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '4px 0 0 0', fontWeight: 500 }}>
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

              <div className="modal-input-grid" style={{ marginBottom: '24px' }}>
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
                  <div style={{ position: 'relative' }}>
                    <div 
                      className="input-field pill" 
                      style={{ 
                        background: 'var(--white)', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'space-between',
                        cursor: 'pointer'
                      }}
                      onClick={() => setIsPastureDropdownOpen(!isPastureDropdownOpen)}
                    >
                      <span style={{ opacity: editingLot?.pasture_id ? 1 : 0.5 }}>
                        {editingLot?.pasture_id 
                          ? pastures.find(p => p.id === editingLot.pasture_id)?.name 
                          : 'Selecionar Pasto...'}
                      </span>
                      <Filter size={14} opacity={0.5} />
                    </div>

                    {isPastureDropdownOpen && (
                      <div style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        background: 'var(--white)',
                        borderRadius: 'var(--radius-md)',
                        boxShadow: '0 10px 30px rgba(0,0,0,0.15)',
                        border: '1px solid var(--glass-border)',
                        marginTop: '8px',
                        zIndex: 100,
                        padding: '12px',
                        maxHeight: '300px',
                        display: 'flex',
                        flexDirection: 'column'
                      }}>
                        <input 
                          type="text"
                          placeholder="Buscar pasto..."
                          className="input-field"
                          style={{ padding: '8px 12px', fontSize: '0.85rem', marginBottom: '8px' }}
                          value={pastureSearch}
                          autoFocus
                          onChange={e => setPastureSearch(e.target.value)}
                          onClick={e => e.stopPropagation()}
                        />
                        <div className="custom-scrollbar" style={{ overflowY: 'auto', flex: 1 }}>
                          {pastures
                            .filter(p => p.name.toLowerCase().includes(pastureSearch.toLowerCase()))
                            .map(p => (
                              <div 
                                key={p.id}
                                style={{
                                  padding: '10px 12px',
                                  fontSize: '0.9rem',
                                  cursor: 'pointer',
                                  borderRadius: '8px',
                                  transition: 'background 0.2s'
                                }}
                                className="table-row-hover"
                                onClick={() => {
                                  setEditingLot({...editingLot, pasture_id: p.id});
                                  setIsPastureDropdownOpen(false);
                                  setPastureSearch('');
                                }}
                              >
                                {p.name}
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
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

      {isBulkModalOpen && (
        <div className="modal-overlay" onClick={() => setIsBulkModalOpen(false)}>
          <div className="modal-box modal-box-lg reveal" style={{ width: 'min(1000px, 98vw)', maxWidth: '1000px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">REGISTRO EM MASSA</h3>
                <p className="modal-subtitle">Cadastre múltiplos lotes simultaneamente</p>
              </div>
              <button onClick={() => setIsBulkModalOpen(false)} className="menu-toggle">
                <X size={20} />
              </button>
            </div>

            <div className="custom-scrollbar" style={{ overflowX: 'auto', marginBottom: '24px', border: '1px solid var(--glass-border)', borderRadius: '16px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead style={{ background: 'var(--main-bg)' }}>
                  <tr>
                    <th style={{ padding: '16px', fontSize: '0.7rem' }} className="text-overline">NOME DO LOTE</th>
                    <th style={{ padding: '16px', fontSize: '0.7rem' }} className="text-overline">QTD ANIMAIS</th>
                    <th style={{ padding: '16px', fontSize: '0.7rem' }} className="text-overline">PASTO (LOCALIZAÇÃO)</th>
                    <th style={{ padding: '16px', fontSize: '0.7rem' }} className="text-overline">SUPLEMENTO</th>
                    <th style={{ padding: '16px', textAlign: 'center' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {bulkLots.map((lot, index) => (
                    <tr key={index} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                      <td style={{ padding: '12px' }}>
                        <input 
                          type="text" 
                          className="input-field" 
                          placeholder="Ex: Lote A" 
                          value={lot.name || ''}
                          onChange={e => {
                            const newLots = [...bulkLots];
                            newLots[index].name = e.target.value;
                            setBulkLots(newLots);
                          }}
                        />
                      </td>
                      <td style={{ padding: '12px', width: '120px' }}>
                        <input 
                          type="number" 
                          className="input-field" 
                          value={lot.animal_count || ''}
                          onChange={e => {
                            const newLots = [...bulkLots];
                            newLots[index].animal_count = parseInt(e.target.value) || 0;
                            setBulkLots(newLots);
                          }}
                        />
                      </td>
                      <td style={{ padding: '12px', minWidth: '200px' }}>
                        <select 
                          className="input-field"
                          value={lot.pasture_id || ''}
                          onChange={e => {
                            const newLots = [...bulkLots];
                            newLots[index].pasture_id = e.target.value;
                            setBulkLots(newLots);
                          }}
                        >
                          <option value="">Buscar Pasto...</option>
                          {pastures.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: '12px', minWidth: '200px' }}>
                        <select 
                          className="input-field"
                          value={lot.supplement_id || ''}
                          onChange={e => {
                            const newLots = [...bulkLots];
                            newLots[index].supplement_id = e.target.value;
                            setBulkLots(newLots);
                          }}
                        >
                          <option value="">Selecione...</option>
                          {supplements.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <button 
                          disabled={bulkLots.length === 1}
                          onClick={() => setBulkLots(bulkLots.filter((_, i) => i !== index))}
                          style={{ background: 'none', border: 'none', color: '#ff4444', cursor: 'pointer', opacity: bulkLots.length === 1 ? 0.3 : 1 }}
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ padding: '16px', background: 'var(--white)', display: 'flex', justifyContent: 'center' }}>
                <button 
                  className="btn-secondary" 
                  style={{ borderStyle: 'dashed', width: '100%', justifyContent: 'center' }}
                  onClick={() => setBulkLots([...bulkLots, { name: '', animal_count: 0, pasture_id: '', supplement_id: '' }])}
                >
                  <Plus size={16} /> ADICIONAR MAIS UMA LINHA
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '16px' }}>
              <button 
                className="btn-secondary" 
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setIsBulkModalOpen(false)}
              >
                CANCELAR
              </button>
              <button 
                className="btn-primary" 
                style={{ flex: 2, justifyContent: 'center' }}
                onClick={handleSaveBulkLots}
              >
                <Check size={20} /> SALVAR TODOS OS LOTES ({bulkLots.filter(l => l.name && l.pasture_id).length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Herd;