import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { addPendingDistribution, syncPendingData, getPendingDistributions, forceSyncPendingData } from '../lib/offlineSync';
import { cacheOfflineData, getCachedOfflineData, isDataStale, getCacheSummary } from '../lib/offlineCache';
import type { OfflineCacheKey } from '../lib/offlineCache';
import CameraCapture from '../components/CameraCapture';
import { 
  Play, 
  ChevronLeft, 
  RefreshCw, 
  Navigation, 
  CheckCircle2, 
  BarChart3, 
  Info,
  Database,
  CloudOff,
  Wifi
} from 'lucide-react';
import { useToast } from '../hooks/useToast';
import type { Retiro, Pasture, Profile, Supplement, Lot, Farm } from '../types';

interface FieldModeProps {
  profile: Profile | null;
}

const FieldMode: React.FC<FieldModeProps> = ({ profile }) => {
  const [farm, setFarm] = useState<Farm | null>(null);
  const [retiros, setRetiros] = useState<Retiro[]>([]);
  const [pastures, setPastures] = useState<Pasture[]>([]);
  const [supplements, setSupplements] = useState<Supplement[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  
  const [selectedRetiro, setSelectedRetiro] = useState<Retiro | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isRouteActive, setIsRouteActive] = useState(false);
  const [selectedLot, setSelectedLot] = useState<Lot | null>(null);
  const { showToast } = useToast();
  
  // Fulfillment Form State
  const [amountBags, setAmountBags] = useState<number>(0);
  const [hadSalt, setHadSalt] = useState<boolean>(false);
  const [hasCocho, setHasCocho] = useState<boolean>(true);
  
  // 4 Photos
  const [cochoBeforePhoto, setCochoBeforePhoto] = useState<string | null>(null);
  const [cochoAfterPhoto, setCochoAfterPhoto] = useState<string | null>(null);
  const [reservoirBeforePhoto, setReservoirBeforePhoto] = useState<string | null>(null);
  const [reservoirAfterPhoto, setReservoirAfterPhoto] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [completedLotIds, setCompletedLotIds] = useState<Set<string>>(new Set());
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isCacheData, setIsCacheData] = useState(false);
  const [cacheInfo, setCacheInfo] = useState<string | null>(null);

  const loadCompletions = async () => {
    if (!profile) return;
    const pending = await getPendingDistributions();
    const completedSet = new Set<string>();
    
    pending.forEach(p => {
      if (p.lot_id) completedSet.add(p.lot_id);
    });

    if (navigator.onLine) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const { data } = await supabase
        .from('distributions')
        .select('lot_id')
        .eq('profile_id', profile.id)
        .gte('created_at', today.toISOString());
      if (data) data.forEach(d => { if (d.lot_id) completedSet.add(d.lot_id); });
    }
    setCompletedLotIds(completedSet);
  };

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncPendingData();
      if (profile?.farm_id) loadFreshData(profile.farm_id);
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (navigator.onLine) syncPendingData();
    loadCompletions();
    if (profile?.farm_id) loadOfflineData(profile.farm_id);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [profile]);

  const loadFreshData = async (farmId: string) => {
    try {
      const [fd, rd, pd, sd, ld] = await Promise.all([
        supabase.from('farms').select('*').eq('id', farmId).single(),
        supabase.from('retiros').select('*').eq('farm_id', farmId).order('name'),
        supabase.from('pastures').select('*, retiros!inner(*)').eq('retiros.farm_id', farmId).order('name'),
        supabase.from('supplements').select('*').eq('farm_id', farmId),
        supabase.from('lots').select('*').eq('farm_id', farmId),
      ]);

      if (fd.data) { setFarm(fd.data as unknown as Farm); await cacheOfflineData('farm', fd.data); }
      if (rd.data) { setRetiros(rd.data); await cacheOfflineData('retiros', rd.data); }
      if (pd.data) { setPastures(pd.data); await cacheOfflineData('pastures', pd.data); }
      if (sd.data) { setSupplements(sd.data); await cacheOfflineData('supplements', sd.data); }
      if (ld.data) { setLots(ld.data); await cacheOfflineData('lots', ld.data); }
      setIsCacheData(false);
    } catch (err) {
      console.error('Error loading fresh data:', err);
    }
  };

  const loadOfflineData = async (farmId: string) => {
    const cacheKeys: OfflineCacheKey[] = ['farm', 'retiros', 'pastures', 'supplements', 'lots'];
    const staleFlags = await Promise.all(cacheKeys.map(k => isDataStale(k, 48 * 60 * 60 * 1000)));
    const allFresh = staleFlags.every(s => !s);

    if (allFresh && navigator.onLine) {
      await loadFreshData(farmId);
      return;
    }

    try {
      const [cachedFarm, cachedRetiros, cachedPastures, cachedSupplements, cachedLots] = await Promise.all([
        getCachedOfflineData<Farm>('farm'),
        getCachedOfflineData<Retiro[]>('retiros'),
        getCachedOfflineData<Pasture[]>('pastures'),
        getCachedOfflineData<Supplement[]>('supplements'),
        getCachedOfflineData<Lot[]>('lots'),
      ]);

      let hasAnyCache = false;
      if (cachedFarm) { setFarm(cachedFarm); hasAnyCache = true; }
      if (cachedRetiros) { setRetiros(cachedRetiros); hasAnyCache = true; }
      if (cachedPastures) { setPastures(cachedPastures); hasAnyCache = true; }
      if (cachedSupplements) { setSupplements(cachedSupplements); hasAnyCache = true; }
      if (cachedLots) { setLots(cachedLots); hasAnyCache = true; }

      if (hasAnyCache) {
        setIsCacheData(true);
        const summary = await getCacheSummary();
        if (summary.length > 0) {
          const oldest = summary.reduce((min, s) => s.age < min.age ? s : min, summary[0]);
          setCacheInfo(`Dados cacheados: ${oldest.age}`);
        }
      }

      if (navigator.onLine && !allFresh) {
        await loadFreshData(farmId);
      }
    } catch (err) {
      console.error('Error loading offline data:', err);
      showToast('Erro ao carregar dados offline.', 'error');
    }
  };

  const getLotTarget = (lot: Lot): { bags: number, kg: number } => {
    const supplement = supplements.find(s => s.id === lot.supplement_id);
    const consumption = supplement?.consumption_g_day || 0;
    const dailyKg = (lot.animal_count * consumption) / 1000;
    const totalTargetKg = dailyKg * 7;
    
    const bagWeight = farm?.bag_weight_kg || 30;
    return {
      bags: Math.ceil(totalTargetKg / bagWeight),
      kg: totalTargetKg
    };
  };

  const handleSelectRetiro = (retiro: Retiro) => {
    setSelectedRetiro(retiro);
    setShowConfirmModal(true);
  };

  const handleStartRoute = () => {
    setIsRouteActive(true);
    setShowConfirmModal(false);
  };

  const handleSelectLot = (lot: Lot) => {
    setSelectedLot(lot);
    const target = getLotTarget(lot);
    setAmountBags(target.bags);
    setHadSalt(false);
    setHasCocho(true);
    setCochoBeforePhoto(null);
    setCochoAfterPhoto(null);
    setReservoirBeforePhoto(null);
    setReservoirAfterPhoto(null);
  };

  const handleSaveFulfillment = async () => {
    if (!profile || !selectedRetiro || !selectedLot || isSaving) return;
    setIsSaving(true);
    const operationId = crypto.randomUUID(); // Single ID for this operation

    if (!navigator.geolocation) {
      showToast('GPS não suportado. Salvando sem localização.', 'info');
      await finalizeSaving(selectedLot.id, null, null, operationId);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (p) => { await finalizeSaving(selectedLot.id, p.coords.latitude, p.coords.longitude, operationId); },
      () => {
        showToast('GPS indisponível. Salvando sem localização para auditoria.', 'info');
        finalizeSaving(selectedLot.id, null, null, operationId);
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const finalizeSaving = async (lotId: string, lat: number | null, lng: number | null, id: string) => {
    try {
      const bagWeight = farm?.bag_weight_kg || 30;
      
      // 1. Save locally (Instant)
      await addPendingDistribution({
        id,
        lot_id: lotId,
        amount_delivered_kg: amountBags * bagWeight,
        delivery_date: new Date().toISOString(),
        had_salt: hadSalt,
        has_cocho: hasCocho,
        cocho_before_photo_base64: cochoBeforePhoto || undefined,
        cocho_after_photo_base64: cochoAfterPhoto || undefined,
        reservoir_before_photo_base64: reservoirBeforePhoto || undefined,
        reservoir_after_photo_base64: reservoirAfterPhoto || undefined,
        latitude: lat ?? undefined,
        longitude: lng ?? undefined
      } as any);

      // 2. Trigger background sync (Non-blocking)
      if (navigator.onLine) {
        syncPendingData().catch(err => console.error('Background sync failed:', err));
      }
      
      // 3. Reset UI IMMEDIATELY
      setAmountBags(0);
      setSelectedLot(null);
      setCochoBeforePhoto(null);
      setCochoAfterPhoto(null);
      setReservoirBeforePhoto(null);
      setReservoirAfterPhoto(null);
      
      await loadCompletions();
      setIsSaving(false); 
      showToast('Abastecimento salvo! Sincronizando fotos em segundo plano...', 'success');
    } catch (err) {
      console.error('Error saving distribution:', err);
      showToast('Erro ao salvar no dispositivo. Tente novamente.', 'error');
      setIsSaving(false);
    }
  };

  const styles = {
    hudContainer: {
      minHeight: '100vh',
      background: 'var(--main-bg)',
      color: 'var(--primary-dark)',
      fontFamily: 'var(--font-body)',
      padding: 'var(--padding-page-mobile)',
      paddingBottom: '120px' // Keyboard safe area
    },
    header: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '24px',
      borderBottom: '1px solid var(--glass-border)',
      paddingBottom: '12px'
    },
    statusBadge: (online: boolean) => ({
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
      background: online ? 'rgba(118,171,61,0.1)' : 'rgba(179,128,83,0.1)',
      border: `1px solid ${online ? 'var(--primary-neon)' : 'var(--accent-brown)'}44`,
      padding: '4px 10px',
      borderRadius: '4px',
      fontSize: '0.7rem',
      fontWeight: 'bold',
      color: online ? 'var(--primary-neon)' : 'var(--accent-brown)',
      textTransform: 'uppercase' as const,
      letterSpacing: '1px'
    }),
    card: {
      background: 'var(--white)',
      border: '1px solid var(--glass-border)',
      borderRadius: '12px',
      padding: '20px',
      marginBottom: '16px',
      cursor: 'pointer',
      transition: 'all 0.2s',
      boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
    },
    accentText: {
      color: 'var(--primary-neon)',
      fontWeight: 'bold'
    },
    title: {
      fontSize: '1.4rem',
      fontFamily: 'var(--font-display)',
      fontWeight: 900,
      textTransform: 'uppercase' as const,
      letterSpacing: '0.15em',
      margin: 0,
      color: 'var(--primary-dark)'
    },
    modalOverlay: {
      position: 'fixed' as const,
      top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0, 0, 0, 0.4)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      backdropFilter: 'blur(4px)'
    },
    modal: {
      background: 'var(--white)',
      width: '90%',
      maxWidth: '400px',
      borderRadius: '16px',
      padding: '32px',
      border: '1px solid var(--primary-neon)',
      textAlign: 'center' as const,
      boxShadow: '0 10px 40px rgba(0,0,0,0.1)'
    },
    btnStart: {
      background: 'var(--brand-gradient)',
      color: '#ffffff',
      border: 'none',
      padding: '16px 32px',
      borderRadius: '8px',
      fontSize: '1.1rem',
      fontFamily: 'var(--font-display)',
      fontWeight: 900,
      marginTop: '24px',
      width: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '10px',
      cursor: 'pointer',
      letterSpacing: '0.1em',
      minHeight: '56px'
    },
    pastureGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
      gap: '12px'
    },
    pastureNode: (done: boolean) => ({
      background: done ? 'rgba(118,171,61,0.05)' : 'var(--white)',
      border: done ? '1px solid var(--primary-neon)88' : '1px solid var(--glass-border)',
      opacity: done ? 0.6 : 1,
      padding: '16px',
      borderRadius: '12px',
      textAlign: 'center' as const,
      position: 'relative' as const,
      display: 'flex',
      flexDirection: 'column' as const,
      alignItems: 'center',
      gap: '8px',
      cursor: 'pointer',
      boxShadow: done ? 'none' : '0 2px 6px rgba(0,0,0,0.03)',
      WebkitTapHighlightColor: 'transparent'
    })
  };

  // 1. SELECT RETIRO
  if (!selectedRetiro || !isRouteActive) {
    return (
      <div style={styles.hudContainer}>
        <div style={styles.header}>
          <div>
            <h1 style={styles.title}>LOGÍSTICA</h1>
            <span style={{ fontSize: '0.7rem', opacity: 0.6, fontWeight: 700, color: 'var(--primary-dark)' }}>MÁXIMA AGRONEGÓCIOS • SISTEMA HUD</span>
            {isCacheData && cacheInfo && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px', fontSize: '0.6rem', color: 'var(--accent-brown)', fontWeight: 700 }}>
                <Database size={10} />
                {cacheInfo}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
            <div style={styles.statusBadge(isOnline)}>
              {isOnline ? <Wifi size={12} /> : <CloudOff size={12} />}
              {isOnline ? 'Network Link Active' : 'Offline Mode'}
            </div>
            {!isOnline && (
              <button
                onClick={async () => {
                  const result = await forceSyncPendingData();
                  if (result.synced > 0) showToast(`${result.synced} registros sincronizados!`, 'success');
                  else if (result.total > 0) showToast('Nenhum registro pronto para sincronizar.', 'info');
                  else showToast('Nenhum registro pendente.', 'info');
                }}
                style={{
                  background: 'rgba(118,171,61,0.1)',
                  border: '1px solid var(--primary-neon)44',
                  borderRadius: '4px',
                  padding: '2px 8px',
                  fontSize: '0.6rem',
                  fontWeight: 'bold',
                  color: 'var(--primary-neon)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <RefreshCw size={10} /> FORÇAR SYNC
              </button>
            )}
          </div>
        </div>

        <h3 style={{ fontSize: '0.8rem', fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--primary-neon)', marginBottom: '16px', letterSpacing: '0.1em' }}>SELECIONE O SETOR DE OPERAÇÃO</h3>
        
        {retiros.map(r => (
          <div key={r.id} style={styles.card} onClick={() => handleSelectRetiro(r)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>{r.name}</h2>
                 <span style={{ fontSize: '0.7rem', color: 'var(--support-green-light)', fontWeight: 800 }}>
                   {lots.filter(l => pastures.find(p => p.id === l.pasture_id)?.retiro_id === r.id).length} ALVOS DISPONÍVEIS
                 </span>
              </div>
              <Play size={24} color="#76ab3d" />
            </div>
          </div>
        ))}

        {showConfirmModal && selectedRetiro && (
          <div style={styles.modalOverlay}>
            <div style={styles.modal}>
               <div style={{ background: 'var(--main-bg)', width: '60px', height: '60px', borderRadius: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', border: '1px solid var(--glass-border)' }}>
                <Navigation size={32} color="#76ab3d" />
              </div>
              <h2 style={{ margin: 0, fontSize: '1.4rem' }}>INICIAR ROTA?</h2>
               <p style={{ color: 'var(--support-green-light)', fontSize: '0.9rem', marginTop: '12px', fontWeight: 600 }}>
                Você está prestes a iniciar os lançamentos no setor <strong>{selectedRetiro.name}</strong>.
              </p>
              <button style={styles.btnStart} onClick={handleStartRoute}>
                CONFIRMAR INÍCIO <Play size={20} fill="#000" />
              </button>
              <button 
                style={{ background: 'none', border: 'none', color: '#888', marginTop: '16px', fontWeight: 700, cursor: 'pointer' }}
                onClick={() => { setShowConfirmModal(false); setSelectedRetiro(null); }}
              >
                CANCELAR
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 2. ACTIVE ROUTE (Lots List)
  if (!selectedLot) {
    const routeLots = lots.filter(l => {
      const p = pastures.find(p => p.id === l.pasture_id);
      return p?.retiro_id === selectedRetiro.id;
    });

    const completedCount = routeLots.filter(l => completedLotIds.has(l.id)).length;

    return (
      <div style={styles.hudContainer}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
           <button onClick={() => setIsRouteActive(false)} style={{ background: 'var(--white)', border: '1px solid var(--glass-border)', color: 'var(--primary-dark)', padding: '10px', borderRadius: '8px' }}>
            <ChevronLeft size={20} />
          </button>
          <div>
            <h1 style={styles.title}>{selectedRetiro.name}</h1>
            <div style={{ fontSize: '0.65rem', color: 'var(--primary-neon)', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Operação em Progresso • {completedCount}/{routeLots.length} Concluídos
            </div>
          </div>
        </div>

        {/* Progress HUD */}
         <div style={{ background: 'var(--white)', padding: '16px', borderRadius: '12px', marginBottom: '24px', border: '1px solid var(--glass-border)', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', fontWeight: 900, marginBottom: '8px' }}>
             <span>PROGRESSO DA ROTA</span>
             <span style={{ color: 'var(--primary-neon)' }}>{routeLots.length > 0 ? Math.round((completedCount/routeLots.length)*100) : 0}%</span>
          </div>
           <div style={{ height: '8px', background: 'var(--main-bg)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--glass-border)' }}>
            <div style={{ height: '100%', background: 'var(--primary-neon)', width: `${routeLots.length > 0 ? (completedCount/routeLots.length)*100 : 0}%`, transition: 'width 0.5s cubic-bezier(0.4, 0, 0.2, 1)' }} />
          </div>
        </div>

        <div style={styles.pastureGrid}>
          {routeLots.map(l => {
            const target = getLotTarget(l);
            const isDone = completedLotIds.has(l.id);
            const p = pastures.find(past => past.id === l.pasture_id);
            
            return (
              <div key={l.id} style={styles.pastureNode(!!isDone)} onClick={() => handleSelectLot(l)}>
                 <div style={{ background: isDone ? 'rgba(118,171,61,0.1)' : 'var(--main-bg)', padding: '12px', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
                  {isDone ? <CheckCircle2 size={24} color="var(--primary-neon)" /> : <BarChart3 size={24} color="#888" />}
                </div>
                <div style={{ fontWeight: 800, fontSize: '0.9rem', textAlign: 'center' }}>
                  <div style={{ color: 'var(--support-green-light)', fontSize: '0.65rem', textTransform: 'uppercase' }}>{p?.name || 'PASTO'}</div>
                  <div style={{ color: 'var(--primary-dark)', fontSize: '1.1rem' }}>{l.name}</div>
                </div>
                <div style={{ fontSize: '0.6rem', color: isDone ? 'var(--primary-neon)' : 'var(--accent-brown)', fontWeight: 900, letterSpacing: '0.05em' }}>
                  {isDone ? 'CARGA CONCLUÍDA' : `${target.bags} SACOS REQUERIDOS`}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 3. FULFILLMENT HUD (Photo & Data Input)
  const lotTarget = getLotTarget(selectedLot);

  return (
    <div style={styles.hudContainer}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
        <button onClick={() => setSelectedLot(null)} style={{ background: 'var(--white)', border: '1px solid var(--glass-border)', color: 'var(--primary-dark)', padding: '10px', borderRadius: '8px' }}>
          <ChevronLeft size={20} />
        </button>
        <div style={{ textAlign: 'right' }}>
           <div style={{ fontSize: '0.7rem', color: 'var(--support-green-light)', fontWeight: 900 }}>{pastures.find(p => p.id === selectedLot.pasture_id)?.name}</div>
           <h1 style={styles.title}>{selectedLot.name}</h1>
           <span style={{ fontSize: '0.7rem', color: 'var(--primary-neon)', fontWeight: 900, letterSpacing: '0.1em' }}>HUD DE ABASTECIMENTO V1.0</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '24px' }}>
         <div style={{ background: 'var(--white)', padding: '16px', borderRadius: '12px', border: '1px solid var(--glass-border)', textAlign: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
            <span style={{ fontSize: '0.6rem', color: 'var(--support-green-light)', fontWeight: 900 }}>META CALCULADA</span>
            <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--primary-neon)' }}>{lotTarget.bags} <small style={{ fontSize: '0.8rem' }}>SC</small></div>
         </div>
         <div style={{ background: 'var(--white)', padding: '16px', borderRadius: '12px', border: '1px solid var(--glass-border)', textAlign: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
            <span style={{ fontSize: '0.6rem', color: 'var(--support-green-light)', fontWeight: 900 }}>INPUT ATUAL</span>
           <div style={{ fontSize: '1.8rem', fontWeight: 900, color: amountBags !== lotTarget.bags ? 'var(--accent-brown)' : 'var(--primary-neon)' }}>
             {amountBags} <small style={{ fontSize: '0.8rem' }}>SC</small>
           </div>
        </div>
      </div>

      <div style={{ background: 'var(--white)', border: '1px solid var(--glass-border)', borderRadius: '16px', padding: '24px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
        
        {/* INFO COMPLEMENTAR */}
        <div style={{ marginBottom: '20px', padding: '12px', background: 'var(--main-bg)', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--support-green-light)' }}>SUPLEMENTO</span>
            <span style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--primary-dark)' }}>{supplements.find(s => s.id === selectedLot.supplement_id)?.name || '---'}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--support-green-light)' }}>REBANHO</span>
            <span style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--primary-dark)' }}>{selectedLot.animal_count} CABEÇAS</span>
          </div>
        </div>
        
        {/* CHECKLIST */}
        <div style={{ marginBottom: '20px' }}>
           <label style={{ fontSize: '0.7rem', fontWeight: 900, color: '#76ab3d', marginBottom: '12px', display: 'block' }}>AUDITORIA DE COCHO</label>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button onClick={() => setHadSalt(true)} className="btn-secondary" style={{ flex: 1, borderColor: hadSalt ? 'var(--primary-neon)' : 'var(--glass-border)', background: hadSalt ? 'rgba(118,171,61,0.1)' : 'transparent', color: hadSalt ? 'var(--primary-neon)' : 'var(--support-green-light)', fontWeight: 800, justifyContent: 'center' }}>COM SAL</button>
              <button onClick={() => setHadSalt(false)} className="btn-secondary" style={{ flex: 1, borderColor: !hadSalt ? 'var(--accent-brown)' : 'var(--glass-border)', background: !hadSalt ? 'rgba(179,128,83,0.1)' : 'transparent', color: !hadSalt ? 'var(--accent-brown)' : 'var(--support-green-light)', fontWeight: 800, justifyContent: 'center' }}>ZERADO</button>
            </div>
        </div>

        {/* BAG INPUT */}
        <div style={{ marginBottom: '32px' }}>
          <label style={{ fontSize: '0.7rem', fontWeight: 900, color: '#76ab3d', marginBottom: '12px', display: 'block' }}>QUANTIDADE DEPOSITADA (SACOS)</label>
           <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
             <button onClick={() => setAmountBags(Math.max(0, amountBags-1))} style={{ width: '60px', height: '60px', borderRadius: '8px', background: 'var(--main-bg)', border: '1px solid var(--glass-border)', color: 'var(--primary-dark)', fontSize: '1.5rem', fontWeight: 900 }}>-</button>
             <input type="number" value={amountBags} onChange={e => setAmountBags(parseInt(e.target.value) || 0)} style={{ flex: 1, background: 'var(--main-bg)', border: '1px solid var(--glass-border)', borderRadius: '8px', height: '60px', textAlign: 'center', color: 'var(--primary-dark)', fontSize: '1.5rem', fontWeight: 900 }} />
             <button onClick={() => setAmountBags(amountBags+1)} style={{ width: '60px', height: '60px', borderRadius: '8px', background: 'var(--main-bg)', border: '1px solid var(--glass-border)', color: 'var(--primary-dark)', fontSize: '1.5rem', fontWeight: 900 }}>+</button>
           </div>
        </div>

        {/* PHOTO SECTIONS */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div>
            <span style={{ fontSize: '0.65rem', fontWeight: 900, color: '#76ab3d', marginBottom: '8px', display: 'block' }}>COCHO: ANTES</span>
            <CameraCapture label="" onCapture={setCochoBeforePhoto} />
          </div>
          <div>
            <span style={{ fontSize: '0.65rem', fontWeight: 900, color: '#76ab3d', marginBottom: '8px', display: 'block' }}>COCHO: DEPOIS</span>
            <CameraCapture label="" onCapture={setCochoAfterPhoto} />
          </div>
          <div>
            <span style={{ fontSize: '0.65rem', fontWeight: 900, color: '#76ab3d', marginBottom: '8px', display: 'block' }}>RES: ANTES</span>
            <CameraCapture label="" onCapture={setReservoirBeforePhoto} />
          </div>
          <div>
            <span style={{ fontSize: '0.65rem', fontWeight: 900, color: '#76ab3d', marginBottom: '8px', display: 'block' }}>RES: DEPOIS</span>
            <CameraCapture label="" onCapture={setReservoirAfterPhoto} />
          </div>
        </div>

        <button 
          onClick={handleSaveFulfillment}
          disabled={isSaving || amountBags <= 0}
          style={{ 
            width: '100%', padding: '20px', borderRadius: '12px', background: '#76ab3d', 
            color: '#000', border: 'none', fontWeight: 900, fontSize: '1.2rem', 
            marginTop: '32px', cursor: 'pointer', display: 'flex', alignItems: 'center', 
            justifyContent: 'center', gap: '12px', opacity: (isSaving || amountBags <= 0) ? 0.5 : 1 
          }}
        >
          {isSaving ? <RefreshCw size={24} className="spin" /> : <CheckCircle2 size={24} />}
          {isSaving ? 'ENVIANDO DADOS...' : 'CONCLUIR ALVO'}
        </button>
      </div>

      <div style={{ marginTop: '24px', padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px', fontSize: '0.75rem', color: '#888', display: 'flex', gap: '12px' }}>
        <Info size={16} />
        <div>
          <strong>GPS Auditoria:</strong> Localização capturada automaticamente no salvamento. Certifique-se de estar próximo ao cocho.
        </div>
      </div>
    </div>
  );
};

export default FieldMode;
