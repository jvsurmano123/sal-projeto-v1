import React, { useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import type { Retiro, Pasture, Profile, Lot, Reservoir, Supplement } from '../types';
import PastureMap from '../components/PastureMap';
import toGeoJSON from 'togeojson';
import { Plus, Upload, MapPin, MapPinPlus, Pencil, Trash2, Check, X, Layers, Droplet, Map as MapIcon, MoveRight, LandPlot, Gauge, Search } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useOfflineData } from '../hooks/useOfflineData';
import { useNavigate } from 'react-router-dom';

interface PasturesProps {
  profile: Profile | null;
}

interface PrefixGroup {
  prefix: string;
  pastures: any[];
  assignedRetiroId: string;
  newRetiroName: string;
}

const Pastures: React.FC<PasturesProps> = ({ profile }) => {
  const [selectedRetiro, setSelectedRetiro] = useState<string>('');
  const [newRetiroName, setNewRetiroName] = useState('');
  const [editingRetiroId, setEditingRetiroId] = useState<string | null>(null);
  const [editingRetiroName, setEditingRetiroName] = useState('');

  // Manual Pasture Creation State
  const [newPastureName, setNewPastureName] = useState('');
  const [newPastureRetiroId, setNewPastureRetiroId] = useState('');
  const [newPastureCapacity, setNewPastureCapacity] = useState('');

  const [pendingPastures, setPendingPastures] = useState<any[]>([]);
  const [selectedPendingId, setSelectedPendingId] = useState<string | null>(null);
  const [editingPasture, setEditingPasture] = useState<Pasture | null>(null);
  const [editingLotId, setEditingLotId] = useState<string>('');
  const [newReservoirName, setNewReservoirName] = useState('');
  const [newReservoirCapacity, setNewReservoirCapacity] = useState<string>('500');

  const [isCreatingLot, setIsCreatingLot] = useState(false);
  const [newLotName, setNewLotName] = useState('');
  const [newLotCount, setNewLotCount] = useState('');
  const [newLotSupplementId, setNewLotSupplementId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [prefixGroups, setPrefixGroups] = useState<PrefixGroup[]>([]);
  const [showPrefixModal, setShowPrefixModal] = useState(false);
  const [pastureListSearch, setPastureListSearch] = useState('');
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Chave de contexto para particionamento de cache offline
  const contextKey = profile?.role === 'foreman' 
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}` 
    : (profile?.role || 'guest');

  const { 
    data: retiros, 
    loading: retirosLoading, 
    refresh: refreshRetiros 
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
    enabled: !!profile?.farm_id
  });

  const { 
    data: pastures, 
    loading: pasturesLoading, 
    refresh: refreshPastures 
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
    data: lots, 
    loading: lotsLoading, 
    refresh: refreshLots 
  } = useOfflineData<Lot>({
    key: `lots_${profile?.farm_id}_${contextKey}`,
    tableName: 'lots',
    filter: (q) => {
      let query = q.eq('farm_id', profile?.farm_id).order('name');
      // RLS cuidará do filtro por retiro para capatazes
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id
  });

  const { 
    data: supplements, 
    loading: supplementsLoading, 
    refresh: refreshSupplements 
  } = useOfflineData<Supplement>({
    key: `supplements_${profile?.farm_id}`, // Supplements are farm-wide
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', profile?.farm_id),
    dependencies: [profile?.farm_id],
    enabled: !!profile?.farm_id
  });

  const { 
    data: reservoirs, 
    loading: reservoirsLoading, 
    refresh: refreshReservoirs 
  } = useOfflineData<Reservoir>({
    key: `reservoirs_${profile?.farm_id}_${contextKey}`,
    tableName: 'reservoirs',
    select: 'id, pasture_id, name, capacity_kg',
    // RLS cuidará do filtro por pasto/retiro
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id
  });

  const isLoading = retirosLoading || pasturesLoading || lotsLoading || supplementsLoading || reservoirsLoading;
  const loading = isLoading || isSubmitting;

  const pasturesBaseForList = useMemo(() => {
    if (selectedRetiro) {
      return pastures.filter((p) => p.retiro_id === selectedRetiro);
    }
    return pastures;
  }, [pastures, selectedRetiro]);

  const pasturesDisplayedInList = useMemo(() => {
    const q = pastureListSearch.trim().toLowerCase();
    if (!q) return pasturesBaseForList;
    return pasturesBaseForList.filter((p) => {
      const retiroName = retiros.find((r) => r.id === p.retiro_id)?.name ?? '';
      const lot = lots.find((l) => l.pasture_id === p.id);
      const lotText = lot ? `${lot.name} ${String(lot.animal_count)}` : '';
      const haystack = `${p.name} ${retiroName} ${lotText}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [pasturesBaseForList, pastureListSearch, retiros, lots]);

  const fetchData = async () => {
    await Promise.all([
      refreshRetiros(),
      refreshPastures(),
      refreshLots(),
      refreshSupplements(),
      refreshReservoirs()
    ]);
  };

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
      const { error } = await supabase
        .from('retiros')
        .update({ name: editingRetiroName })
        .eq('id', id);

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
    if (!confirm('Deseja realmente excluir este retiro (se houver pastos nele, a operação pode falhar ou apagar em cascata)?')) return;
    const { error } = await supabase.from('retiros').delete().eq('id', id);
    if (error) {
      showToast('Erro ao excluir (Pode haver pastos ligados): ' + error.message, 'error');
    } else {
      await refreshRetiros();
      if (selectedRetiro === id) setSelectedRetiro('');
      showToast('Retiro removido.', 'info');
      fetchData();
    }
  };

  const handleCreateManualPasture = async () => {
    if (!newPastureName || !newPastureRetiroId || !profile?.farm_id) return;
    setIsSubmitting(true);
    
    const { error } = await supabase.from('pastures').insert({
      name: newPastureName,
      retiro_id: newPastureRetiroId,
      capacity: Number(newPastureCapacity) || 0,
      geometry: null
    });

    if (error) {
      showToast('Erro ao criar pasto: ' + error.message, 'error');
    } else {
      setNewPastureName('');
      setNewPastureRetiroId('');
      setNewPastureCapacity('');
      showToast('Pasto cadastrado manualmente.', 'success');
      await fetchData();
    }
    setIsSubmitting(false);
  };

  const sanitizeCoordinates = (coords: any): any => {
    if (!Array.isArray(coords)) return null;

    if (coords.length >= 2 && typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      if (!isNaN(coords[0]) && !isNaN(coords[1])) {
        return [coords[0], coords[1]];
      }
      return null;
    }

    const sanitized = coords
      .map((child: any) => sanitizeCoordinates(child))
      .filter((child: any) => child !== null && (!Array.isArray(child) || child.length > 0));

    return sanitized.length > 0 ? sanitized : null;
  };

  const handleKmlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsSubmitting(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const kmlText = event.target?.result as string;
        const parser = new DOMParser();
        const kmlDom = parser.parseFromString(kmlText, 'text/xml');
        const geojson = toGeoJSON.kml(kmlDom);

        const imported = (geojson.features as any[])
          .map((feature: any, index: number) => {
            if (!feature?.geometry) return null;
            const { type, coordinates } = feature.geometry;
            if (type !== 'Polygon' && type !== 'MultiPolygon') return null;
            
            const cleanCoords = sanitizeCoordinates(coordinates);
            if (!cleanCoords) return null;

            return {
              tempId: `pending-${index}`,
              name: feature.properties?.name || `Pasto ${index + 1}`,
              geometry: { ...feature, geometry: { ...feature.geometry, coordinates: cleanCoords } },
              retiro_id: selectedRetiro || '',
              capacity: ''
            };
          })
          .filter(Boolean);

        if (imported.length > 0) {
          const groupsMap = new Map<string, any[]>();
          imported.forEach(p => {
            if (!p) return;
            const exactMatch = retiros.find(r => r.name.toLowerCase() === p.name.toLowerCase());
            if (exactMatch) {
              p.retiro_id = exactMatch.id;
              const pref = exactMatch.name;
              if (!groupsMap.has(pref)) groupsMap.set(pref, []);
              groupsMap.get(pref)!.push(p);
              return;
            }

            const match = p.name.match(/^([a-zA-Z\s-]+?)([\s-]*\d.*)?$/);
            let prefix = match && match[1].trim() ? match[1].trim() : 'Geral';
            prefix = prefix.replace(/[-_]$/, '').trim();
            if (!prefix) prefix = 'Geral';
            
            if (!groupsMap.has(prefix)) groupsMap.set(prefix, []);
            groupsMap.get(prefix)!.push(p);
          });

          const groupsArray = Array.from(groupsMap.entries()).map(([prefix, items]) => {
            const existingRetiro = retiros.find(r => r.name.toLowerCase() === prefix.toLowerCase());
            return {
              prefix,
              pastures: items,
              assignedRetiroId: existingRetiro ? existingRetiro.id : '',
              newRetiroName: ''
            };
          });

          setPrefixGroups(groupsArray);
          setPendingPastures(imported);
          const firstImported = imported.find(i => i !== null);
          if (firstImported) {
            setSelectedPendingId(firstImported.tempId);
          }
          setShowPrefixModal(true);
        } else {
          showToast('Nenhum polígono válido encontrado.', 'error');
        }
      } catch (err) {
        showToast('Erro ao processar KML. Verifique o arquivo.', 'error');
      } finally {
        setIsSubmitting(false);
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const applyPrefixGroups = async () => {
    setIsSubmitting(true);
    let updatedPending = [...pendingPastures];

    try {
      for (const group of prefixGroups) {
        let targetRetiroId = group.assignedRetiroId;
        
        if (!targetRetiroId && group.newRetiroName && profile?.farm_id) {
          const { data, error } = await supabase.from('retiros').insert({
            name: group.newRetiroName,
            farm_id: profile.farm_id
          }).select().single();

          if (error) throw error;
          if (data) {
            targetRetiroId = data.id;
            await refreshRetiros();
          }
        }

        if (targetRetiroId) {
          const groupTempIds = group.pastures.map(p => p.tempId);
          updatedPending = updatedPending.map(p => 
            groupTempIds.includes(p.tempId) ? { ...p, retiro_id: targetRetiroId } : p
          );
        }
      }

      setPendingPastures(updatedPending);
      setShowPrefixModal(false);
      showToast('Retiros vinculados aos polígonos.', 'success');
    } catch (e: any) {
      showToast('Erro ao aplicar retiros: ' + e.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveAllPending = async () => {
    if (pendingPastures.length === 0) return;
    
    const unassigned = pendingPastures.some(p => !p.retiro_id);
    if (unassigned) {
      showToast('Atribua todos os pastos a um retiro primeiro.', 'info');
      return;
    }

    setIsSubmitting(true);
    const toInsert = pendingPastures.map(p => ({
      name: p.name,
      geometry: p.geometry,
      retiro_id: p.retiro_id,
      capacity: Number(p.capacity) || 0
    }));

    const { error } = await supabase.from('pastures').insert(toInsert);
    
    if (error) {
      showToast('Erro ao salvar pastos: ' + error.message, 'error');
    } else {
      setPendingPastures([]);
      setSelectedPendingId(null);
      fetchData();
      showToast('Importação geográfica concluída!', 'success');
    }
    setIsSubmitting(false);
  };

  const updatePendingPasture = (tempId: string, updates: any) => {
    setPendingPastures(prev => prev.map(p => p.tempId === tempId ? { ...p, ...updates } : p));
  };

  const handleUpdatePasture = async () => {
    if (!editingPasture) return;
    setIsSubmitting(true);
    const { error } = await supabase
      .from('pastures')
      .update({
        name: editingPasture.name,
        retiro_id: editingPasture.retiro_id,
        capacity: Number(editingPasture.capacity) || 0
      })
      .eq('id', editingPasture.id);
    
    if (error) {
      showToast('Erro ao atualizar: ' + error.message, 'error');
    } else {
      const oldLot = lots.find(l => l.pasture_id === editingPasture.id);
      if (oldLot && oldLot.id !== editingLotId) {
        await supabase.from('lots').update({ pasture_id: null }).eq('id', oldLot.id);
      }
      if (editingLotId && (!oldLot || oldLot.id !== editingLotId)) {
        await supabase.from('lots').update({ pasture_id: editingPasture.id }).eq('id', editingLotId);
      }

      await fetchData();
      setEditingPasture(null);
      setEditingLotId('');
      showToast('Configurações do pasto salvas.', 'success');
    }
    setIsSubmitting(false);
  };

  const handleDeletePasture = async () => {
    if (!editingPasture) return;
    if (!confirm(`Deseja excluir o pasto ${editingPasture.name}?`)) return;
    setIsSubmitting(true);
    const { error } = await supabase.from('pastures').delete().eq('id', editingPasture.id);
    
    if (error) {
      showToast('Erro ao excluir: ' + error.message, 'error');
    } else {
      const oldLot = lots.find(l => l.pasture_id === editingPasture.id);
      if (oldLot) await supabase.from('lots').update({ pasture_id: null }).eq('id', oldLot.id);

      await fetchData();
      setEditingPasture(null);
      setEditingLotId('');
    }
    setIsSubmitting(false);
  };

  const handleCreateReservoir = async () => {
    if (!editingPasture || !newReservoirName) return;
    setIsSubmitting(true);
    const { error } = await supabase.from('reservoirs').insert({
      pasture_id: editingPasture.id,
      name: newReservoirName,
      capacity_kg: Number(newReservoirCapacity) || 10
    });
    if (error) {
      showToast('Erro ao criar cocho: ' + error.message, 'error');
    } else {
      await fetchData();
      setNewReservoirName('');
      setNewReservoirCapacity('500');
    }
    setIsSubmitting(false);
  };

  const handleCreateLotAssociated = async () => {
    if (!profile?.farm_id || !editingPasture || !newLotName || !newLotCount) return;
    setIsSubmitting(true);

    const { data, error } = await supabase.from('lots').insert({
      farm_id: profile.farm_id,
      name: newLotName,
      animal_count: Number(newLotCount),
      pasture_id: editingPasture.id,
      supplement_id: newLotSupplementId || null
    }).select().single();

    if (error) {
      showToast('Erro ao criar lote: ' + error.message, 'error');
    } else if (data) {
      await fetchData();
      setEditingLotId(data.id);
      setIsCreatingLot(false);
      setNewLotName('');
      setNewLotCount('');
      setNewLotSupplementId('');
      showToast('Lote criado e associado.', 'success');
    }
    setIsSubmitting(false);
  };

  const handleDeleteReservoir = async (id: string) => {
    if (!window.confirm('Excluir bebedouro/cocho?')) return;
    setIsSubmitting(true);
    const { error } = await supabase.from('reservoirs').delete().eq('id', id);
    if (!error) {
      showToast('Infraestrutura removida.', 'info');
      await fetchData();
    }
    setIsSubmitting(false);
  };

  const combinedGeoJSON = useMemo(() => ({
    type: 'FeatureCollection',
    features: pastures
      .map(p => {
        if (!p.geometry) return null;
        const featGeom = p.geometry.geometry || p.geometry;
        const type = featGeom.type;
        const coordinates = featGeom.coordinates;
        
        if (type !== 'Polygon' && type !== 'MultiPolygon') return null;
        
        const cleanCoords = sanitizeCoordinates(coordinates);
        if (!cleanCoords) return null;

        return {
          type: 'Feature',
          id: p.id,
          geometry: { ...featGeom, coordinates: cleanCoords },
          properties: { ...(p.geometry.properties || {}), name: p.name }
        };
      })
      .filter(Boolean)
  }), [pastures]);

  const pendingGeoJSON = {
    type: 'FeatureCollection',
    features: pendingPastures.map(p => ({ ...p.geometry, id: p.tempId, properties: { ...p.geometry.properties, name: p.name } }))
  };

  if (loading && !showPrefixModal && !editingPasture) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)' }}>Processando requisições...</div>;
  }

  return (
    <div className="reveal page-container">
      <header className="page-header">
        <h1 className="page-title">Cartografia & Pastos</h1>
        <p className="page-subtitle">Gestão de limites geográficos e retiros operacionais</p>
      </header>

      <div className="section-grid pastures-layout">
        <aside className="pastures-aside">
          <section className="card card-hover pastures-retiros-card">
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

            <div className="custom-scrollbar pastures-retiro-list" style={{ maxHeight: '240px', overflowY: 'auto' }}>
              {retiros.map(r => (
                <div 
                  key={r.id} 
                  style={{ 
                    padding: '12px 16px', 
                    borderRadius: '12px', 
                    marginBottom: '10px',
                    background: selectedRetiro === r.id ? 'var(--primary-dark)' : 'var(--main-bg)',
                    color: selectedRetiro === r.id ? 'var(--white)' : 'var(--primary-dark)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.95rem',
                    minHeight: '52px',
                    border: '1px solid var(--glass-border)',
                    transition: 'all 0.3s ease',
                    cursor: 'pointer'
                  }}
                  className={selectedRetiro === r.id ? '' : 'hover-glow'}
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
                      <button onClick={() => handleUpdateRetiro(r.id)} style={{ color: 'var(--support-green)', background: 'transparent', border: 'none', cursor: 'pointer' }}><Check size={16} /></button>
                      <button onClick={() => setEditingRetiroId(null)} style={{ color: 'var(--accent-brown)', background: 'transparent', border: 'none', cursor: 'pointer' }}><X size={16} /></button>
                    </div>
                  ) : (
                    <>
                      <div 
                        style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, cursor: 'pointer' }}
                        onClick={() => setSelectedRetiro(r.id)}
                      >
                        <MapPin size={16} color={selectedRetiro === r.id ? 'var(--primary-neon)' : 'var(--support-green)'} />
                        <span style={{ fontWeight: '600', color: selectedRetiro === r.id ? 'var(--white)' : 'rgba(173, 164, 164, 1)' }}>{r.name}</span>
                      </div>
                      <div style={{ display: 'flex', gap: '12px' }}>
                        <Pencil 
                          size={14} 
                          style={{ cursor: 'pointer', opacity: 0.7 }} 
                          onClick={(e) => { e.stopPropagation(); setEditingRetiroId(r.id); setEditingRetiroName(r.name); }} 
                        />
                        <Trash2 
                          size={14} 
                          style={{ cursor: 'pointer', color: 'var(--accent-brown)', opacity: 0.7 }} 
                          onClick={(e) => { e.stopPropagation(); handleDeleteRetiro(r.id); }} 
                        />
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="card card-hover">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 className="text-overline" style={{ color: 'var(--support-green)' }}>IMPORTAÇÃO GEOGRÁFICA</h3>
              <label className="btn-primary" style={{ padding: '8px 16px', fontSize: '0.85rem', cursor: 'pointer', opacity: loading ? 0.5 : 1 }}>
                <Upload size={16} /> Importar KML
                <input type="file" accept=".kml" onChange={handleKmlUpload} style={{ display: 'none' }} disabled={loading} />
              </label>
            </div>

            {pendingPastures.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: '0.8rem', color: 'var(--support-green)', fontWeight: '600' }}>{pendingPastures.length} polígonos detectados</p>
                  <button onClick={() => setShowPrefixModal(true)} className="btn-primary" style={{ padding: '4px 8px', fontSize: '0.75rem', background: 'var(--primary-dark)', display: 'flex', gap: '4px' }}>
                    <Layers size={12} /> Separar
                  </button>
                </div>
                <div style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid var(--glass-border)', borderRadius: '12px', padding: '8px' }}>
                  {pendingPastures.map(p => (
                    <div 
                      key={p.tempId} 
                      onClick={() => setSelectedPendingId(p.tempId)}
                      style={{ 
                        padding: '12px', 
                        borderRadius: '8px', 
                        marginBottom: '8px',
                        background: selectedPendingId === p.tempId ? 'rgba(40,59,47,0.05)' : 'transparent',
                        borderLeft: `4px solid ${p.retiro_id ? 'var(--primary-neon)' : 'var(--accent-brown)'}`
                      }}
                    >
                      <input 
                        className="input-field" 
                        placeholder="Nome do Pasto"
                        value={p.name} 
                        onChange={(e) => updatePendingPasture(p.tempId, { name: e.target.value })}
                        style={{ marginBottom: '8px', fontSize: '0.85rem', padding: '6px 10px' }}
                      />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <select 
                          className="input-field"
                          value={p.retiro_id}
                          onChange={(e) => updatePendingPasture(p.tempId, { retiro_id: e.target.value })}
                          style={{ fontSize: '0.8rem', padding: '6px 10px', flex: 2 }}
                        >
                          <option value="">Retiro...</option>
                          {retiros.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </select>
                        <input 
                          type="number"
                          className="input-field"
                          placeholder="Cap. (UA)"
                          value={p.capacity || ''}
                          onChange={(e) => updatePendingPasture(p.tempId, { capacity: e.target.value })}
                          style={{ fontSize: '0.8rem', padding: '6px 10px', flex: 1 }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={handleSaveAllPending} className="btn-primary" style={{ flex: 1 }} disabled={loading}>Salvar Tudo</button>
                  <button onClick={() => setPendingPastures([])} className="btn-primary" style={{ background: 'var(--accent-brown)', flex: 1 }} disabled={loading}>Cancelar</button>
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '24px', opacity: 0.5 }}>
                <Upload size={32} style={{ marginBottom: '12px' }} />
                <p style={{ fontSize: '0.85rem' }}>Suba um arquivo KML geral para começar a mapear seua pastos.</p>
              </div>
            )}
          </section>

          {/* CADASTRO MANUAL DE PASTO */}
          <section className="card card-hover pastures-manual-card">
            <div className="card-header pastures-retiro-card-header">
              <h3 className="text-overline pastures-retiro-card-title" style={{ color: 'var(--support-green)' }}>
                CADASTRO MANUAL
              </h3>
            </div>
            <div className="pastures-manual-form">
              <label className="pastures-retiro-input-wrap">
                <span className="sr-only">Nome do pasto</span>
                <LandPlot size={20} className="pastures-retiro-input-icon" strokeWidth={2} aria-hidden />
                <input
                  type="text"
                  className="pastures-retiro-input"
                  placeholder="Nome do pasto"
                  value={newPastureName}
                  onChange={(e) => setNewPastureName(e.target.value)}
                  autoComplete="off"
                />
              </label>
              <label className="pastures-retiro-input-wrap pastures-select-wrap">
                <span className="sr-only">Retiro</span>
                <MapPin size={20} className="pastures-retiro-input-icon" strokeWidth={2} aria-hidden />
                <select
                  className="pastures-retiro-input pastures-retiro-select"
                  value={newPastureRetiroId}
                  onChange={(e) => setNewPastureRetiroId(e.target.value)}
                >
                  <option value="">Selecionar retiro...</option>
                  {retiros.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="pastures-retiro-input-wrap">
                <span className="sr-only">Capacidade em UA (opcional)</span>
                <Gauge size={20} className="pastures-retiro-input-icon" strokeWidth={2} aria-hidden />
                <input
                  type="number"
                  className="pastures-retiro-input"
                  placeholder="Cap. (UA) — opcional"
                  min={0}
                  step={1}
                  value={newPastureCapacity}
                  onChange={(e) => setNewPastureCapacity(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="btn-primary pastures-manual-submit-btn"
                onClick={handleCreateManualPasture}
                disabled={loading || !newPastureName || !newPastureRetiroId}
              >
                <Plus size={18} strokeWidth={2.2} aria-hidden />
                Cadastrar pasto
              </button>
            </div>
          </section>
        </aside>

        <section className="card pastures-map-section">
          <div style={{ position: 'absolute', top: '16px', left: '16px', zIndex: 10, background: 'var(--card-bg)', padding: '8px 16px', borderRadius: '30px', boxShadow: 'var(--shadow-premium)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MapIcon size={18} className="text-primary-neon" />
            <span style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-primary, var(--primary-dark))' }}>MAPA INTERATIVO</span>
          </div>
          <PastureMap 
            geojsonData={combinedGeoJSON} 
            pendingGeoJSON={pendingGeoJSON}
            selectedFeatureId={selectedPendingId || editingPasture?.id || undefined}
            onFeatureSelect={(f) => {
              if (f.id?.toString().startsWith('pending')) {
                setSelectedPendingId(f.id);
                setEditingPasture(null);
              } else {
                const saved = pastures.find(p => p.id === f.id);
                if (saved) {
                  setEditingPasture(saved);
                  const sl = lots.find(l => l.pasture_id === saved.id);
                  setEditingLotId(sl ? sl.id : '');
                  setSelectedPendingId(null);
                }
              }
            }}
          />
        </section>
      </div>

      {/* ── LISTA DE PASTOS ── */}
      <section className="card" style={{ marginTop: '32px', padding: 0, overflow: 'visible' }}>
        <div className="card-header responsive-header pastures-list-header">
          <div className="pastures-list-header__row">
            <div>
              <h3 className="text-overline" style={{ color: 'var(--text-secondary)' }}>PASTOS CADASTRADOS</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary, #999)', margin: 0, marginTop: '2px' }}>
                {pastureListSearch.trim() ? (
                  <>
                    <strong style={{ color: 'var(--text-primary)' }}>{pasturesDisplayedInList.length}</strong>
                    {' '}
                    {pasturesDisplayedInList.length === 1 ? 'resultado' : 'resultados'}
                    {' · '}
                    {pasturesBaseForList.length} no{selectedRetiro ? ' retiro' : ' total'}
                  </>
                ) : selectedRetiro ? (
                  <>
                    {pasturesBaseForList.length} pastos no retiro selecionado
                    <button
                      type="button"
                      onClick={() => setSelectedRetiro('')}
                      style={{ marginLeft: '12px', background: 'none', border: 'none', color: 'var(--primary-neon)', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700 }}
                    >
                      Ver todos ×
                    </button>
                  </>
                ) : (
                  `${pastures.length} pastos no total`
                )}
              </p>
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary, #aaa)', fontWeight: 600, flexShrink: 0 }}>
              Clique para editar
            </span>
          </div>
          <div className="pastures-list-search">
            <label className="pastures-retiro-input-wrap pastures-list-search__field" htmlFor="pasture-list-search-input">
              <span className="sr-only">Buscar pastos</span>
              <Search size={20} className="pastures-retiro-input-icon" strokeWidth={2} aria-hidden />
              <input
                id="pasture-list-search-input"
                type="search"
                className="pastures-retiro-input"
                placeholder="Buscar por pasto, retiro ou lote…"
                value={pastureListSearch}
                onChange={(e) => setPastureListSearch(e.target.value)}
                autoComplete="off"
                enterKeyHint="search"
              />
            </label>
            {pastureListSearch.trim() ? (
              <button
                type="button"
                className="pastures-list-search__clear"
                onClick={() => setPastureListSearch('')}
                aria-label="Limpar busca"
              >
                <X size={18} strokeWidth={2.2} aria-hidden />
              </button>
            ) : null}
          </div>
        </div>

        <div className="pastures-card-grid">
          {pasturesBaseForList.length === 0 ? (
            <div
              className="pastures-card-grid__empty"
              style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-secondary, #bbb)' }}
            >
              <Layers size={32} style={{ marginBottom: '8px', opacity: 0.4 }} />
              <p style={{ fontSize: '0.9rem', margin: 0 }}>
                {selectedRetiro ? 'Nenhum pasto neste retiro.' : 'Nenhum pasto cadastrado. Importe um arquivo KML ou use o cadastro manual.'}
              </p>
            </div>
          ) : pasturesDisplayedInList.length === 0 ? (
            <div
              className="pastures-card-grid__empty"
              style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-secondary, #bbb)' }}
            >
              <Search size={32} style={{ marginBottom: '8px', opacity: 0.4 }} />
              <p style={{ fontSize: '0.9rem', margin: 0 }}>
                Nenhum pasto corresponde à busca &quot;{pastureListSearch.trim()}&quot;.
              </p>
              <button
                type="button"
                onClick={() => setPastureListSearch('')}
                style={{
                  marginTop: '12px',
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary-neon)',
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                }}
              >
                Limpar busca
              </button>
            </div>
          ) : (
            pasturesDisplayedInList.map(p => {
              const retiro = retiros.find(r => r.id === p.retiro_id);
              const lot = lots.find(l => l.pasture_id === p.id);
              const pastureReservoirs = reservoirs.filter(r => r.pasture_id === p.id);
              const openEditor = () => {
                setEditingPasture(p);
                const sl = lots.find(l => l.pasture_id === p.id);
                setEditingLotId(sl ? sl.id : '');
                setSelectedPendingId(null);
              };
              return (
                <article
                  key={p.id}
                  className="pasture-list-card"
                  role="button"
                  tabIndex={0}
                  aria-label={`Editar pasto ${p.name}`}
                  onClick={openEditor}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openEditor();
                    }
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 12,
                      marginBottom: 14,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '8px',
                          height: '8px',
                          borderRadius: '50%',
                          background: 'var(--primary-neon)',
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          fontSize: '0.95rem',
                          lineHeight: 1.3,
                          wordBreak: 'break-word',
                        }}
                      >
                        {p.name}
                      </span>
                    </div>
                    <Pencil size={15} style={{ color: 'var(--text-secondary)', opacity: 0.7, flexShrink: 0 }} aria-hidden />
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
                    <div>
                      <dt className="text-overline" style={{ color: 'var(--text-secondary)', marginBottom: 6, fontSize: '0.65rem', letterSpacing: '0.06em' }}>
                        Retiro
                      </dt>
                      <dd style={{ margin: 0 }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '4px 12px',
                            background: 'rgba(118,171,61,0.1)',
                            color: 'var(--text-primary)',
                            borderRadius: '20px',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                          }}
                        >
                          {retiro?.name || '—'}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-overline" style={{ color: 'var(--text-secondary)', marginBottom: 6, fontSize: '0.65rem', letterSpacing: '0.06em' }}>
                        Cap. (UA)
                      </dt>
                      <dd style={{ margin: 0, fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                        {p.capacity ? `${p.capacity} UA` : <span style={{ color: 'var(--text-secondary, #ccc)', fontWeight: 500 }}>—</span>}
                      </dd>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <dt className="text-overline" style={{ color: 'var(--text-secondary)', marginBottom: 6, fontSize: '0.65rem', letterSpacing: '0.06em' }}>
                        Lote associado
                      </dt>
                      <dd style={{ margin: 0 }}>
                        {lot ? (
                          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--accent-brown)' }}>
                            {lot.name} ({lot.animal_count} cab.)
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-secondary, #ccc)', fontSize: '0.85rem' }}>Sem lote</span>
                        )}
                      </dd>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <dt className="text-overline" style={{ color: 'var(--text-secondary)', marginBottom: 6, fontSize: '0.65rem', letterSpacing: '0.06em' }}>
                        Cochos
                      </dt>
                      <dd style={{ margin: 0 }}>
                        {pastureReservoirs.length > 0 ? (
                          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            {pastureReservoirs.length} cocho(s)
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-secondary, #ccc)', fontSize: '0.85rem' }}>—</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* FAB - Transferência rápida de lotes */}
      <button
        onClick={() => navigate('/transferir')}
        aria-label="Transferir lotes entre pastos"
        style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          width: '60px',
          height: '60px',
          borderRadius: '16px',
          border: 'none',
          background: 'var(--accent, #2E7D32)',
          color: '#FFFFFF',
          boxShadow: '0 4px 16px rgba(46, 125, 50, 0.4)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          transition: 'transform 0.15s ease, box-shadow 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'scale(1.05)';
          e.currentTarget.style.boxShadow = '0 6px 20px rgba(46, 125, 50, 0.5)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'scale(1)';
          e.currentTarget.style.boxShadow = '0 4px 16px rgba(46, 125, 50, 0.4)';
        }}
      >
        <MoveRight size={24} />
      </button>

      {editingPasture && (
        <div className="modal-overlay" onClick={() => setEditingPasture(null)}>
          <div className="modal-box reveal" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '1.05rem' }}>Editar Pasto Salvo</h3>
              <button className="menu-toggle" onClick={() => setEditingPasture(null)}><X size={20} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 500, marginBottom: '6px', display: 'block' }}>Nome do Pasto</label>
                <input 
                  className="input-field" 
                  placeholder="Nome do Pasto"
                  value={editingPasture.name} 
                  onChange={(e) => setEditingPasture({ ...editingPasture, name: e.target.value })}
                  style={{ fontSize: '0.95rem', padding: '12px 14px' }}
                />
              </div>
              
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 500, marginBottom: '6px', display: 'block' }}>Retiro de Lotação</label>
                <select 
                  className="input-field"
                  value={editingPasture.retiro_id}
                  onChange={(e) => setEditingPasture({ ...editingPasture, retiro_id: e.target.value })}
                  style={{ fontSize: '0.95rem', padding: '12px 14px' }}
                >
                  <option value="">Selecione o Retiro...</option>
                  {retiros.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 500, marginBottom: '6px', display: 'block' }}>Quantidade de Cabeças / Cap. (UA)</label>
                <input 
                  type="number"
                  className="input-field"
                  placeholder="Cap. Média (UA)"
                  value={editingPasture.capacity}
                  onChange={(e) => setEditingPasture({ ...editingPasture, capacity: Number(e.target.value) })}
                  style={{ fontSize: '0.95rem', padding: '12px 14px' }}
                />
              </div>

              <div style={{ marginTop: '8px', padding: '12px', background: 'rgba(0,0,0,0.02)', borderRadius: '8px' }}>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 600, marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Lote Associado</span>
                  {!isCreatingLot && (
                    <button onClick={() => setIsCreatingLot(true)} style={{ background: 'transparent', border: 'none', color: 'var(--primary-neon)', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Plus size={12} /> Novo Lote
                    </button>
                  )}
                </label>
                
                {isCreatingLot ? (
                  <div style={{ background: 'var(--white)', padding: '12px', borderRadius: '8px', border: '1px dashed var(--primary-neon)', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>Criar Novo Lote</span>
                      <button onClick={() => setIsCreatingLot(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary, #999)', cursor: 'pointer' }}><X size={14} /></button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <input type="text" className="input-field" placeholder="Nome do Lote" value={newLotName} onChange={e => setNewLotName(e.target.value)} style={{ fontSize: '0.85rem', padding: '8px' }} />
                      <input type="number" className="input-field" placeholder="Nº de Cabeças" value={newLotCount} onChange={e => setNewLotCount(e.target.value)} style={{ fontSize: '0.85rem', padding: '8px' }} />
                      <select className="input-field" value={newLotSupplementId} onChange={e => setNewLotSupplementId(e.target.value)} style={{ fontSize: '0.85rem', padding: '8px' }}>
                        <option value="">Selecione o Suplemento (Opcional)</option>
                        {supplements.map(s => <option key={s.id} value={s.id}>{s.name} ({s.consumption_g_day}g/dia)</option>)}
                      </select>
                      <button onClick={handleCreateLotAssociated} className="btn-primary" style={{ padding: '8px', fontSize: '0.85rem' }} disabled={loading}>Criar e Associar ao Pasto</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <select 
                      className="input-field"
                      value={editingLotId}
                      onChange={(e) => setEditingLotId(e.target.value)}
                      style={{ fontSize: '0.9rem', padding: '10px 14px' }}
                    >
                      <option value="">Nenhum lote associado</option>
                      {lots.map(l => (
                        <option key={l.id} value={l.id}>
                          {l.name} ({l.animal_count} cabeças) {l.pasture_id && l.id !== editingLotId ? ' - Atualmente em outro pasto' : ''}
                        </option>
                      ))}
                    </select>
                    <p style={{ fontSize: '0.75rem', color: 'var(--support-green)', marginTop: '6px' }}>*Selecione o Lote que se encontra fisicamente neste pasto no momento.</p>
                  </>
                )}
              </div>

              <div style={{ marginTop: '4px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 600, marginBottom: '8px' }}>
                  <Droplet size={14} /> Reservatórios (Cochos)
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {reservoirs.filter(r => r.pasture_id === editingPasture.id).map(res => (
                    <div key={res.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'var(--white)', border: '1px solid var(--glass-border)', borderRadius: '6px', alignItems: 'center' }}>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--text-primary)' }}>{res.name}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--support-green)' }}>Capacidade: {res.capacity_kg} sacos</span>
                      </div>
                      <button onClick={() => handleDeleteReservoir(res.id)} style={{ background: 'transparent', border: 'none', color: 'var(--accent-brown)', cursor: 'pointer' }}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                  <input type="text" className="input-field" placeholder="Nome do Cocho" value={newReservoirName} onChange={(e) => setNewReservoirName(e.target.value)} style={{ fontSize: '0.8rem', padding: '8px' }} />
                  <input type="number" className="input-field" placeholder="Cap.(Sacos)" value={newReservoirCapacity} onChange={(e) => setNewReservoirCapacity(e.target.value)} style={{ fontSize: '0.8rem', padding: '8px', width: '90px' }} />
                  <button onClick={handleCreateReservoir} className="btn-primary" style={{ padding: '8px', background: 'var(--primary-dark)' }}><Plus size={16} /></button>
                </div>
              </div>
              
              <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                <button onClick={handleUpdatePasture} className="btn-primary" style={{ flex: 1, padding: '12px' }} disabled={loading}>Salvar Alterações</button>
                <button onClick={handleDeletePasture} className="btn-primary" style={{ background: 'var(--accent-brown)', color: '#fff', padding: '12px' }} disabled={loading} title="Excluir"><Trash2 size={18} /></button>
                <button onClick={() => setEditingPasture(null)} className="btn-primary" style={{ background: 'transparent', color: 'var(--text-primary)', border: '1px solid var(--glass-border)', padding: '12px' }} disabled={loading}>Cancelar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showPrefixModal && (
        <div className="modal-overlay" onClick={() => setShowPrefixModal(false)}>
          <div className="modal-box modal-box-lg reveal" style={{ maxHeight: '88vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', marginBottom: '4px' }}>Separação Inteligente por Retiro</h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{prefixGroups.length} agrupamentos detectados pelo prefixo do nome.</p>
              </div>
              <button className="menu-toggle" onClick={() => setShowPrefixModal(false)}><X size={20} /></button>
            </div>
            
            <div style={{ overflowY: 'auto', flex: 1, paddingRight: '12px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {prefixGroups.map((group, index) => (
                <div key={index} style={{ background: 'var(--main-bg)', padding: '16px', borderRadius: '12px', borderLeft: '4px solid var(--primary-neon)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div>
                      <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)' }}>Grupo: {group.prefix}</span>
                      <span style={{ marginLeft: '8px', fontSize: '0.8rem', background: 'rgba(127,157,113,0.2)', padding: '4px 8px', borderRadius: '12px', color: 'var(--support-green)' }}>
                        {group.pastures.length} pastos mapeados
                      </span>
                    </div>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--support-green)', marginBottom: '16px', fontStyle: 'italic' }}>
                    (Ex: {group.pastures.slice(0, 5).map(p => p.name).join(', ')}{group.pastures.length > 5 ? '...' : ''})
                  </p>
                  
                  <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>Selecionar Retiro Existente</label>
                      <select 
                        className="input-field"
                        value={group.assignedRetiroId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPrefixGroups(prev => prev.map((g, i) => i === index ? { ...g, assignedRetiroId: val, newRetiroName: '' } : g));
                        }}
                        style={{ marginTop: '4px', fontSize: '0.9rem' }}
                      >
                        <option value="">Selecione...</option>
                        {retiros.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                      </select>
                    </div>
                    <span style={{ color: 'var(--support-green)', fontSize: '0.8rem', fontWeight: 600 }}>OU</span>
                    <div style={{ flex: 1 }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>Criar Novo Retiro</label>
                      <input 
                        type="text"
                        className="input-field"
                        placeholder={`Ex: Retiro ${group.prefix}`}
                        value={group.newRetiroName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPrefixGroups(prev => prev.map((g, i) => i === index ? { ...g, newRetiroName: val, assignedRetiroId: '' } : g));
                        }}
                        style={{ marginTop: '4px', fontSize: '0.9rem' }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--glass-border)' }}>
              <button 
                onClick={applyPrefixGroups} 
                className="btn-primary" 
                style={{ flex: 2, padding: '12px', fontSize: '1rem' }} 
                disabled={loading}
              >
                {loading ? 'Aplicando...' : 'Aplicar Organização aos Pastos'}
              </button>
              <button 
                onClick={() => setShowPrefixModal(false)} 
                className="btn-primary" 
                style={{ background: 'transparent', color: 'var(--text-primary)', border: '1px solid var(--glass-border)', flex: 1, padding: '12px' }} 
                disabled={loading}
              >
                Pular
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Pastures;