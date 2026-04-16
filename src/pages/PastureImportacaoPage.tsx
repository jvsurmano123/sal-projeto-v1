import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { Pasture, Profile, Retiro } from '../types';
import PastureMap from '../components/PastureMap';
import toGeoJSON from 'togeojson';
import { Upload, Layers, Map as MapIcon, X, Monitor } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useOfflineData } from '../hooks/useOfflineData';
import { sanitizeCoordinates } from '../utils/pastureGeo';
import { useMediaQuery } from '../hooks/useMediaQuery';

interface Props {
  profile: Profile | null;
}

interface PrefixGroup {
  prefix: string;
  pastures: any[];
  assignedRetiroId: string;
  newRetiroName: string;
}

const PastureImportacaoPage: React.FC<Props> = ({ profile }) => {
  const [pendingPastures, setPendingPastures] = useState<any[]>([]);
  const [selectedPendingId, setSelectedPendingId] = useState<string | null>(null);
  const [prefixGroups, setPrefixGroups] = useState<PrefixGroup[]>([]);
  const [showPrefixModal, setShowPrefixModal] = useState(false);
  const [defaultRetiroForImport, setDefaultRetiroForImport] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { showToast } = useToast();

  const showPastureMap = useMediaQuery('(min-width: 1025px)');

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

  const {
    data: pastures,
    loading: pasturesLoading,
    refresh: refreshPastures,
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
    enabled: !!profile?.farm_id,
  });

  const loading = retirosLoading || pasturesLoading || isSubmitting;

  const fetchPasturesAfterImport = async () => {
    await refreshPastures();
    await refreshRetiros();
  };

  const combinedGeoJSON = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: pastures
        .map((p) => {
          if (!p.geometry) return null;
          const featGeom = p.geometry.geometry || p.geometry;
          const type = featGeom.type;
          const coordinates = featGeom.coordinates;

          if (type !== 'Polygon' && type !== 'MultiPolygon') return null;

          const cleanCoords = sanitizeCoordinates(coordinates);
          if (!cleanCoords) return null;

          return {
            type: 'Feature' as const,
            id: p.id,
            geometry: { ...featGeom, coordinates: cleanCoords },
            properties: { ...(p.geometry.properties || {}), name: p.name },
          };
        })
        .filter(Boolean),
    }),
    [pastures]
  );

  const pendingGeoJSON = {
    type: 'FeatureCollection' as const,
    features: pendingPastures.map((p) => ({
      ...p.geometry,
      id: p.tempId,
      properties: { ...p.geometry.properties, name: p.name },
    })),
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
              retiro_id: defaultRetiroForImport || '',
              capacity: '',
            };
          })
          .filter(Boolean);

        if (imported.length > 0) {
          const groupsMap = new Map<string, any[]>();
          imported.forEach((p) => {
            if (!p) return;
            const exactMatch = retiros.find((r) => r.name.toLowerCase() === p.name.toLowerCase());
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
            const existingRetiro = retiros.find((r) => r.name.toLowerCase() === prefix.toLowerCase());
            return {
              prefix,
              pastures: items,
              assignedRetiroId: existingRetiro ? existingRetiro.id : '',
              newRetiroName: '',
            };
          });

          setPrefixGroups(groupsArray);
          setPendingPastures(imported);
          const firstImported = imported.find((i) => i !== null);
          if (firstImported) {
            setSelectedPendingId(firstImported.tempId);
          }
          setShowPrefixModal(true);
        } else {
          showToast('Nenhum polígono válido encontrado.', 'error');
        }
      } catch {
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
            farm_id: profile.farm_id,
          }).select().single();

          if (error) throw error;
          if (data) {
            targetRetiroId = data.id;
            await refreshRetiros();
          }
        }

        if (targetRetiroId) {
          const groupTempIds = group.pastures.map((p) => p.tempId);
          updatedPending = updatedPending.map((p) =>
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

    const unassigned = pendingPastures.some((p) => !p.retiro_id);
    if (unassigned) {
      showToast('Atribua todos os pastos a um retiro primeiro.', 'info');
      return;
    }

    setIsSubmitting(true);
    const toInsert = pendingPastures.map((p) => ({
      name: p.name,
      geometry: p.geometry,
      retiro_id: p.retiro_id,
      capacity: Number(p.capacity) || 0,
    }));

    const { error } = await supabase.from('pastures').insert(toInsert);

    if (error) {
      showToast('Erro ao salvar pastos: ' + error.message, 'error');
    } else {
      setPendingPastures([]);
      setSelectedPendingId(null);
      await fetchPasturesAfterImport();
      showToast('Importação geográfica concluída!', 'success');
    }
    setIsSubmitting(false);
  };

  const updatePendingPasture = (tempId: string, updates: any) => {
    setPendingPastures((prev) => prev.map((p) => (p.tempId === tempId ? { ...p, ...updates } : p)));
  };

  if (loading && !showPrefixModal && pendingPastures.length === 0) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '40vh' }}>
        Carregando…
      </div>
    );
  }

  return (
    <div className="reveal page-container">
      <header className="page-header">
        <h1 className="page-title">Importação geográfica</h1>
        <p className="page-subtitle">Envie um arquivo KML, vincule retiros e salve os polígonos no mapa</p>
      </header>

      {retiros.length === 0 ? (
        <div className="card" style={{ maxWidth: 560, margin: '0 auto 24px', padding: '24px', textAlign: 'center' }}>
          <p style={{ marginBottom: '16px', color: 'var(--text-secondary)' }}>
            Cadastre ao menos um retiro antes de importar pastos por KML.
          </p>
          <Link to="/pastos/retiros" className="btn-primary" style={{ display: 'inline-flex' }}>
            Cadastrar retiros
          </Link>
        </div>
      ) : null}

      <div className="section-grid pastures-layout">
        <aside className="pastures-aside">
          <section className="card card-hover">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: 12 }}>
              <h3 className="text-overline" style={{ color: 'var(--support-green)' }}>
                IMPORTAÇÃO GEOGRÁFICA
              </h3>
              <label className="btn-primary" style={{ padding: '8px 16px', fontSize: '0.85rem', cursor: 'pointer', opacity: loading ? 0.5 : 1 }}>
                <Upload size={16} /> Importar KML
                <input type="file" accept=".kml" onChange={handleKmlUpload} style={{ display: 'none' }} disabled={loading} />
              </label>
            </div>

            <label className="pastures-retiro-input-wrap pastures-select-wrap" style={{ marginBottom: 16 }}>
              <span className="sr-only">Retiro padrão para novos polígonos</span>
              <select
                className="pastures-retiro-input pastures-retiro-select"
                value={defaultRetiroForImport}
                onChange={(e) => setDefaultRetiroForImport(e.target.value)}
                style={{ width: '100%' }}
              >
                <option value="">Retiro padrão (opcional)</option>
                {retiros.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0 0 16px' }}>
              Se escolhido, novos polígonos começam com esse retiro; você pode alterar por item ou usar a separação
              inteligente.
            </p>

            {pendingPastures.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: '0.8rem', color: 'var(--support-green)', fontWeight: '600' }}>
                    {pendingPastures.length} polígonos detectados
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowPrefixModal(true)}
                    className="btn-primary"
                    style={{ padding: '4px 8px', fontSize: '0.75rem', background: 'var(--primary-dark)', display: 'flex', gap: '4px' }}
                  >
                    <Layers size={12} /> Separar
                  </button>
                </div>
                <div style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid var(--glass-border)', borderRadius: '12px', padding: '8px' }}>
                  {pendingPastures.map((p) => (
                    <div
                      key={p.tempId}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedPendingId(p.tempId)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedPendingId(p.tempId);
                        }
                      }}
                      style={{
                        padding: '12px',
                        borderRadius: '8px',
                        marginBottom: '8px',
                        background: selectedPendingId === p.tempId ? 'rgba(40,59,47,0.05)' : 'transparent',
                        borderLeft: `4px solid ${p.retiro_id ? 'var(--primary-neon)' : 'var(--accent-brown)'}`,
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
                          {retiros.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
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
                  <button type="button" onClick={handleSaveAllPending} className="btn-primary" style={{ flex: 1 }} disabled={loading}>
                    Salvar Tudo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingPastures([]);
                      setSelectedPendingId(null);
                    }}
                    className="btn-primary"
                    style={{ background: 'var(--accent-brown)', flex: 1 }}
                    disabled={loading}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '24px', opacity: 0.5 }}>
                <Upload size={32} style={{ marginBottom: '12px' }} />
                <p style={{ fontSize: '0.85rem' }}>Envie um arquivo KML para mapear os pastos.</p>
              </div>
            )}
          </section>
        </aside>

        {showPastureMap ? (
          <section className="card pastures-map-section">
            <div
              style={{
                position: 'absolute',
                top: '16px',
                left: '16px',
                zIndex: 10,
                background: 'var(--card-bg)',
                padding: '8px 16px',
                borderRadius: '30px',
                boxShadow: 'var(--shadow-premium)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <MapIcon size={18} className="text-primary-neon" />
              <span style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-primary, var(--primary-dark))' }}>
                PRÉ-VISUALIZAÇÃO
              </span>
            </div>
            <PastureMap
              geojsonData={combinedGeoJSON}
              pendingGeoJSON={pendingGeoJSON}
              selectedFeatureId={selectedPendingId || undefined}
              onFeatureSelect={(f) => {
                if (f.id?.toString().startsWith('pending')) {
                  setSelectedPendingId(f.id as string);
                }
              }}
            />
          </section>
        ) : (
          <section className="card pastures-map-unavailable" role="status" aria-live="polite">
            <div className="pastures-map-unavailable__inner">
              <Monitor size={40} strokeWidth={1.75} className="text-primary-neon" aria-hidden />
              <h2 className="pastures-map-unavailable__title">Pré-visualização no computador</h2>
              <p className="pastures-map-unavailable__text">
                O mapa de pré-visualização dos polígonos do KML está disponível apenas em telas largas (PC). Você pode enviar o
                arquivo e concluir a importação; a lista à esquerda mostra os itens pendentes.
              </p>
            </div>
          </section>
        )}
      </div>

      {showPrefixModal && (
        <div className="modal-overlay" onClick={() => setShowPrefixModal(false)}>
          <div
            className="modal-box modal-box-lg reveal"
            style={{ maxHeight: '88vh', display: 'flex', flexDirection: 'column' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', marginBottom: '4px' }}>Separação Inteligente por Retiro</h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  {prefixGroups.length} agrupamentos detectados pelo prefixo do nome.
                </p>
              </div>
              <button type="button" className="menu-toggle" onClick={() => setShowPrefixModal(false)} aria-label="Fechar">
                <X size={20} />
              </button>
            </div>

            <div style={{ overflowY: 'auto', flex: 1, paddingRight: '12px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {prefixGroups.map((group, index) => (
                <div
                  key={index}
                  style={{
                    background: 'var(--main-bg)',
                    padding: '16px',
                    borderRadius: '12px',
                    borderLeft: '4px solid var(--primary-neon)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div>
                      <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)' }}>Grupo: {group.prefix}</span>
                      <span
                        style={{
                          marginLeft: '8px',
                          fontSize: '0.8rem',
                          background: 'rgba(127,157,113,0.2)',
                          padding: '4px 8px',
                          borderRadius: '12px',
                          color: 'var(--support-green)',
                        }}
                      >
                        {group.pastures.length} pastos mapeados
                      </span>
                    </div>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--support-green)', marginBottom: '16px', fontStyle: 'italic' }}>
                    (Ex:{' '}
                    {group.pastures
                      .slice(0, 5)
                      .map((p) => p.name)
                      .join(', ')}
                    {group.pastures.length > 5 ? '...' : ''})
                  </p>

                  <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>Selecionar Retiro Existente</label>
                      <select
                        className="input-field"
                        value={group.assignedRetiroId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPrefixGroups((prev) =>
                            prev.map((g, i) => (i === index ? { ...g, assignedRetiroId: val, newRetiroName: '' } : g))
                          );
                        }}
                        style={{ marginTop: '4px', fontSize: '0.9rem' }}
                      >
                        <option value="">Selecione...</option>
                        {retiros.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <span style={{ color: 'var(--support-green)', fontSize: '0.8rem', fontWeight: 600 }}>OU</span>
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>Criar Novo Retiro</label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder={`Ex: Retiro ${group.prefix}`}
                        value={group.newRetiroName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPrefixGroups((prev) =>
                            prev.map((g, i) => (i === index ? { ...g, newRetiroName: val, assignedRetiroId: '' } : g))
                          );
                        }}
                        style={{ marginTop: '4px', fontSize: '0.9rem' }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--glass-border)' }}>
              <button type="button" onClick={applyPrefixGroups} className="btn-primary" style={{ flex: 2, padding: '12px', fontSize: '1rem' }} disabled={loading}>
                {loading ? 'Aplicando...' : 'Aplicar Organização aos Pastos'}
              </button>
              <button
                type="button"
                onClick={() => setShowPrefixModal(false)}
                className="btn-primary"
                style={{
                  background: 'transparent',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--glass-border)',
                  flex: 1,
                  padding: '12px',
                }}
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

export default PastureImportacaoPage;
