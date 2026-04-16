import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { Retiro, Pasture, Profile, Lot, Reservoir, Supplement } from '../types';
import PastureMap from '../components/PastureMap';
import { Plus, Pencil, Trash2, X, Layers, Droplet, Map as MapIcon, MoveRight, Search, Monitor } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useOfflineData } from '../hooks/useOfflineData';
import { useNavigate } from 'react-router-dom';
import { sanitizeCoordinates } from '../utils/pastureGeo';
import { useMediaQuery } from '../hooks/useMediaQuery';

interface PasturesProps {
  profile: Profile | null;
}

const Pastures: React.FC<PasturesProps> = ({ profile }) => {
  const [selectedRetiro, setSelectedRetiro] = useState<string>('');
  const [editingPasture, setEditingPasture] = useState<Pasture | null>(null);
  const [editingLotId, setEditingLotId] = useState<string>('');
  const [newReservoirName, setNewReservoirName] = useState('');
  const [newReservoirCapacity, setNewReservoirCapacity] = useState<string>('500');

  const [isCreatingLot, setIsCreatingLot] = useState(false);
  const [newLotName, setNewLotName] = useState('');
  const [newLotCount, setNewLotCount] = useState('');
  const [newLotSupplementId, setNewLotSupplementId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pastureListSearch, setPastureListSearch] = useState('');
  const [selectedPastureIds, setSelectedPastureIds] = useState<Set<string>>(() => new Set());
  const selectAllVisibleRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();
  const navigate = useNavigate();

  /** Mapa Leaflet só em viewport larga (PC); mobile/tablet usam só a lista. */
  const showPastureMap = useMediaQuery('(min-width: 1025px)');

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

  const visiblePastureIds = useMemo(
    () => pasturesDisplayedInList.map((p) => p.id),
    [pasturesDisplayedInList]
  );

  const allVisibleSelected =
    visiblePastureIds.length > 0 && visiblePastureIds.every((id) => selectedPastureIds.has(id));
  const someVisibleSelected = visiblePastureIds.some((id) => selectedPastureIds.has(id));

  useEffect(() => {
    const el = selectAllVisibleRef.current;
    if (el) {
      el.indeterminate = someVisibleSelected && !allVisibleSelected;
    }
  }, [someVisibleSelected, allVisibleSelected, visiblePastureIds.length]);

  const togglePastureSelection = (id: string) => {
    setSelectedPastureIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectAllVisible = () => {
    setSelectedPastureIds((prev) => {
      const next = new Set(prev);
      const allSel =
        visiblePastureIds.length > 0 && visiblePastureIds.every((id) => next.has(id));
      if (allSel) {
        visiblePastureIds.forEach((id) => next.delete(id));
      } else {
        visiblePastureIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleBulkDeletePastures = async () => {
    const ids = [...selectedPastureIds];
    if (ids.length === 0) return;
    if (
      !confirm(
        `Excluir ${ids.length} pasto(s)? Lotes associados serão desvinculados. Cochos nestes pastos também serão removidos. Esta ação não pode ser desfeita.`
      )
    ) {
      return;
    }
    setIsSubmitting(true);
    try {
      const { error: lotsErr } = await supabase
        .from('lots')
        .update({ pasture_id: null })
        .in('pasture_id', ids);
      if (lotsErr) throw lotsErr;

      const { error: resErr } = await supabase.from('reservoirs').delete().in('pasture_id', ids);
      if (resErr) throw resErr;

      const { error: pastoErr } = await supabase.from('pastures').delete().in('id', ids);
      if (pastoErr) throw pastoErr;

      setSelectedPastureIds(new Set());
      if (editingPasture && ids.includes(editingPasture.id)) {
        setEditingPasture(null);
        setEditingLotId('');
      }
      await fetchData();
      showToast(`${ids.length} pasto(s) excluído(s).`, 'success');
    } catch (error: unknown) {
      console.error(error);
      const msg = error instanceof Error ? error.message : String(error);
      showToast('Erro ao excluir pastos: ' + msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const fetchData = async () => {
    await Promise.all([
      refreshRetiros(),
      refreshPastures(),
      refreshLots(),
      refreshSupplements(),
      refreshReservoirs()
    ]);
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

  const emptyPendingGeoJSON = useMemo(
    () => ({ type: 'FeatureCollection' as const, features: [] as any[] }),
    []
  );

  if (loading && !editingPasture) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)' }}>Processando requisições...</div>;
  }

  return (
    <div className="reveal page-container">
      <header className="page-header">
        <h1 className="page-title">Mapa e pastagens</h1>
        <p className="page-subtitle">
          {showPastureMap
            ? 'Visualize polígonos, filtre por retiro e edite pastos na lista abaixo'
            : 'Filtre por retiro e edite pastos na lista — o mapa interativo fica disponível no computador'}
        </p>
      </header>

      <div className="section-grid pastures-layout pastures-layout--map-only">
        {showPastureMap ? (
          <section className="card pastures-map-section">
            <div style={{ position: 'absolute', top: '16px', left: '16px', zIndex: 10, background: 'var(--card-bg)', padding: '8px 16px', borderRadius: '30px', boxShadow: 'var(--shadow-premium)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MapIcon size={18} className="text-primary-neon" />
              <span style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-primary, var(--primary-dark))' }}>MAPA INTERATIVO</span>
            </div>
            <PastureMap
              geojsonData={combinedGeoJSON}
              pendingGeoJSON={emptyPendingGeoJSON}
              selectedFeatureId={editingPasture?.id || undefined}
              onFeatureSelect={(f) => {
                const saved = pastures.find((p) => p.id === f.id);
                if (saved) {
                  setEditingPasture(saved);
                  const sl = lots.find((l) => l.pasture_id === saved.id);
                  setEditingLotId(sl ? sl.id : '');
                }
              }}
            />
          </section>
        ) : (
          <section className="card pastures-map-unavailable" role="status" aria-live="polite">
            <div className="pastures-map-unavailable__inner">
              <Monitor size={40} strokeWidth={1.75} className="text-primary-neon" aria-hidden />
              <h2 className="pastures-map-unavailable__title">Mapa no computador</h2>
              <p className="pastures-map-unavailable__text">
                A visualização em mapa com polígonos está disponível apenas em telas largas (navegador no PC).
                Neste aparelho, use a lista de pastos abaixo para buscar, filtrar e editar.
              </p>
            </div>
          </section>
        )}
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
                  `${pasturesBaseForList.length} pastos no retiro filtrado`
                ) : (
                  `${pastures.length} pastos no total`
                )}
              </p>
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary, #aaa)', fontWeight: 600, flexShrink: 0 }}>
              Clique no card para editar · use a caixa para selecionar
            </span>
          </div>
          <div className="pastures-list-filter-retiro">
            <label htmlFor="pastures-filter-retiro" className="pastures-list-filter-retiro__label">
              Filtrar por retiro
            </label>
            <select
              id="pastures-filter-retiro"
              className="pastures-retiro-input pastures-retiro-select pastures-list-filter-retiro__select"
              value={selectedRetiro}
              onChange={(e) => setSelectedRetiro(e.target.value)}
            >
              <option value="">Todos os retiros</option>
              {retiros.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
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
          {pasturesDisplayedInList.length > 0 ? (
            <div className="pastures-list-bulk" role="toolbar" aria-label="Seleção em lote de pastos">
              <label className="pastures-list-bulk__select-all">
                <input
                  ref={selectAllVisibleRef}
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={handleToggleSelectAllVisible}
                  aria-label={`Selecionar todos os ${pasturesDisplayedInList.length} pastos visíveis na lista`}
                />
                <span>
                  Selecionar todos ({pasturesDisplayedInList.length} na lista)
                </span>
              </label>
              {selectedPastureIds.size > 0 ? (
                <>
                  <span className="pastures-list-bulk__count" aria-live="polite">
                    {selectedPastureIds.size} selecionado(s)
                  </span>
                  <button
                    type="button"
                    className="pastures-list-bulk__clear"
                    onClick={() => setSelectedPastureIds(new Set())}
                  >
                    Limpar seleção
                  </button>
                  <button
                    type="button"
                    className="btn-secondary pastures-list-bulk__delete"
                    onClick={handleBulkDeletePastures}
                    disabled={loading}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      borderColor: 'var(--error, #c62828)',
                      color: 'var(--error, #c62828)',
                    }}
                  >
                    <Trash2 size={16} strokeWidth={2.2} aria-hidden />
                    Excluir selecionados
                  </button>
                </>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="pastures-card-grid">
          {pasturesBaseForList.length === 0 ? (
            <div
              className="pastures-card-grid__empty"
              style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-secondary, #bbb)' }}
            >
              <Layers size={32} style={{ marginBottom: '8px', opacity: 0.4 }} />
              <p style={{ fontSize: '0.9rem', margin: 0 }}>
                {selectedRetiro ? (
                  'Nenhum pasto neste retiro.'
                ) : (
                  <>
                    Nenhum pasto cadastrado. Use{' '}
                    <Link to="/pastos/importacao" style={{ color: 'var(--primary-neon)', fontWeight: 700 }}>
                      importação KML
                    </Link>{' '}
                    ou{' '}
                    <Link to="/pastos/cadastro" style={{ color: 'var(--primary-neon)', fontWeight: 700 }}>
                      cadastro manual
                    </Link>
                    .
                  </>
                )}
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
              };
              const isSelected = selectedPastureIds.has(p.id);
              return (
                <article
                  key={p.id}
                  className={`pasture-list-card${isSelected ? ' pasture-list-card--selected' : ''}`}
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
                      <label
                        className="pasture-list-card__check"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => togglePastureSelection(p.id)}
                          aria-label={`Selecionar pasto ${p.name} para exclusão em lote`}
                        />
                      </label>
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
    </div>
  );
};

export default Pastures;