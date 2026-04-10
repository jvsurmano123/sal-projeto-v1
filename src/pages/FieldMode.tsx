import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { addPendingDistribution, syncPendingData, getPendingDistributions } from '../lib/offlineSync';
import CameraCapture from '../components/CameraCapture';
import { 
  Play, 
  ChevronLeft, 
  RefreshCw, 
  Navigation, 
  CheckCircle2, 
  BarChart3, 
  Info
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
  const [selectedPasture, setSelectedPasture] = useState<Pasture | null>(null);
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

  // Persistence Key
  const FIELD_SESSION_KEY = 'field_mode_v1_session';

  // Persistence Logic - Save on change
  useEffect(() => {
    if (isRouteActive || selectedRetiro) {
      const sessionData = {
        selectedRetiro,
        isRouteActive,
        selectedPasture,
        amountBags,
        hadSalt,
        hasCocho,
        cochoBeforePhoto,
        cochoAfterPhoto,
        reservoirBeforePhoto,
        reservoirAfterPhoto,
        completedLotIds: Array.from(completedLotIds)
      };
      localStorage.setItem(FIELD_SESSION_KEY, JSON.stringify(sessionData));
    }
  }, [
    selectedRetiro, isRouteActive, selectedPasture, 
    amountBags, hadSalt, hasCocho,
    cochoBeforePhoto, cochoAfterPhoto, 
    reservoirBeforePhoto, reservoirAfterPhoto,
    completedLotIds
  ]);

  // Persistence Logic - Load on mount
  useEffect(() => {
    const saved = localStorage.getItem(FIELD_SESSION_KEY);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.selectedRetiro) setSelectedRetiro(data.selectedRetiro);
        if (data.isRouteActive) setIsRouteActive(data.isRouteActive);
        if (data.selectedPasture) setSelectedPasture(data.selectedPasture);
        if (data.amountBags !== undefined) setAmountBags(data.amountBags);
        if (data.hadSalt !== undefined) setHadSalt(data.hadSalt);
        if (data.hasCocho !== undefined) setHasCocho(data.hasCocho);
        setCochoBeforePhoto(data.cochoBeforePhoto || null);
        setCochoAfterPhoto(data.cochoAfterPhoto || null);
        setReservoirBeforePhoto(data.reservoirBeforePhoto || null);
        setReservoirAfterPhoto(data.reservoirAfterPhoto || null);
        if (data.completedLotIds) setCompletedLotIds(new Set(data.completedLotIds));
      } catch (e) {
        console.error("Error restoring session", e);
      }
    }
  }, []);

  // Navigation Guard - Browser close / refresh
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isRouteActive || selectedPasture) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isRouteActive, selectedPasture]);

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
    const handleOnline = () => { setIsOnline(true); syncPendingData(); };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (navigator.onLine) syncPendingData();
    loadCompletions();
    if (profile?.farm_id) loadDataForOffline(profile.farm_id);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [profile]);

  const loadDataForOffline = async (farmId: string) => {
    try {
      const { data: fd } = await supabase.from('farms').select('*').eq('id', farmId).single();
      const { data: rd } = await supabase.from('retiros').select('*').eq('farm_id', farmId).order('name');
      const { data: pd } = await supabase.from('pastures').select('*, retiros!inner(*)').eq('retiros.farm_id', farmId).order('name');
      const { data: sd } = await supabase.from('supplements').select('*').eq('farm_id', farmId);
      const { data: ld } = await supabase.from('lots').select('*').eq('farm_id', farmId);

      if (fd) { setFarm(fd as unknown as Farm); localStorage.setItem('offline_farm', JSON.stringify(fd)); }
      if (rd) { setRetiros(rd); localStorage.setItem('offline_retiros', JSON.stringify(rd)); }
      if (pd) { setPastures(pd); localStorage.setItem('offline_pastures', JSON.stringify(pd)); }
      if (sd) { setSupplements(sd); localStorage.setItem('offline_supplements', JSON.stringify(sd)); }
      if (ld) { setLots(ld); localStorage.setItem('offline_lots', JSON.stringify(ld)); }
    } catch (err) {
      console.log('Using offline cache');
    } finally {
      const cachedFarm = localStorage.getItem('offline_farm');
      const cachedRetiros = localStorage.getItem('offline_retiros');
      const cachedPastures = localStorage.getItem('offline_pastures');
      if (cachedFarm) setFarm(JSON.parse(cachedFarm));
      if (cachedRetiros) setRetiros(JSON.parse(cachedRetiros));
      if (cachedPastures) setPastures(JSON.parse(cachedPastures));
    }
  };

  const getPastureTarget = (pastureId: string): { bags: number, kg: number, lotId: string | null } => {
    const pastureLots = lots.filter(l => l.pasture_id === pastureId);
    let totalTargetKg = 0;
    pastureLots.forEach(lot => {
      const supplement = supplements.find(s => s.id === lot.supplement_id);
      const consumption = supplement?.consumption_g_day || 0;
      const dailyKg = (lot.animal_count * consumption) / 1000;
      totalTargetKg += dailyKg * 7;
    });
    const bagWeight = farm?.bag_weight_kg || 30;
    return {
      bags: Math.ceil(totalTargetKg / bagWeight),
      kg: totalTargetKg,
      lotId: pastureLots.length > 0 ? pastureLots[0].id : null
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

  const handleSelectPasture = (pasture: Pasture) => {
    // If photos or bags filled, confirm
    if (amountBags > 0 || cochoBeforePhoto || cochoAfterPhoto) {
       if (!window.confirm('Existem dados não salvos no pasto atual. Deseja mudar de pasto?')) return;
    }

    setSelectedPasture(pasture);
    const target = getPastureTarget(pasture.id);
    setAmountBags(target.bags);
    setHadSalt(false);
    setHasCocho(true);
    setCochoBeforePhoto(null);
    setCochoAfterPhoto(null);
    setReservoirBeforePhoto(null);
    setReservoirAfterPhoto(null);
  };

  const handleClearSession = () => {
    if (window.confirm('Deseja realmente cancelar toda a operação e limpar o progresso?')) {
      localStorage.removeItem(FIELD_SESSION_KEY);
      setIsRouteActive(false);
      setSelectedRetiro(null);
      setSelectedPasture(null);
      setCompletedLotIds(new Set());
      setCochoBeforePhoto(null);
      setCochoAfterPhoto(null);
      setReservoirBeforePhoto(null);
      setReservoirAfterPhoto(null);
      setAmountBags(0);
    }
  };

  const handleSaveFulfillment = async () => {
    if (!profile || !selectedRetiro || !selectedPasture) return;
    const target = getPastureTarget(selectedPasture.id);
    if (!target.lotId) { 
      showToast('Nenhum lote ativo neste pasto.', 'error'); 
      return; 
    }

    setIsSaving(true);
    if (!navigator.geolocation) { 
      showToast('GPS não suportado neste dispositivo.', 'error'); 
      setIsSaving(false); 
      return; 
    }

    navigator.geolocation.getCurrentPosition(
      async (p) => { await finalizeSaving(target.lotId!, p.coords.latitude, p.coords.longitude); },
      () => { 
        showToast('Localização necessária para auditoria de campo.', 'info'); 
        setIsSaving(false); 
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const finalizeSaving = async (lotId: string, lat: number, lng: number) => {
    try {
      const bagWeight = farm?.bag_weight_kg || 30;
      await addPendingDistribution({
        lot_id: lotId,
        amount_delivered_kg: amountBags * bagWeight,
        delivery_date: new Date().toISOString(),
        had_salt: hadSalt,
        has_cocho: hasCocho,
        cocho_before_photo_base64: cochoBeforePhoto || undefined,
        cocho_after_photo_base64: cochoAfterPhoto || undefined,
        reservoir_before_photo_base64: reservoirBeforePhoto || undefined,
        reservoir_after_photo_base64: reservoirAfterPhoto || undefined,
        latitude: lat,
        longitude: lng
      });

      if (navigator.onLine) await syncPendingData();
      
      // Clear specific pasture fulfillment state but keep the route session
      setAmountBags(0);
      setCochoBeforePhoto(null);
      setCochoAfterPhoto(null);
      setReservoirBeforePhoto(null);
      setReservoirAfterPhoto(null);
      setSelectedPasture(null);
      
      await loadCompletions();
      showToast('Alvo concluído e sincronizado!', 'success');
    } catch (err) {
      showToast('Erro ao salvar operação. Tente novamente.', 'error');
    } finally {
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
          </div>
          <div style={styles.statusBadge(isOnline)}>
            {isOnline ? <RefreshCw size={12} className="spin" /> : <RefreshCw size={12} />}
            {isOnline ? 'Network Link Active' : 'Offline Mode'}
          </div>
        </div>

        <h3 style={{ fontSize: '0.8rem', fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--primary-neon)', marginBottom: '16px', letterSpacing: '0.1em' }}>SELECIONE O SETOR DE OPERAÇÃO</h3>
        
        {retiros.map(r => (
          <div key={r.id} style={styles.card} onClick={() => handleSelectRetiro(r)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>{r.name}</h2>
                 <span style={{ fontSize: '0.7rem', color: 'var(--support-green-light)', fontWeight: 800 }}>{pastures.filter(p => p.retiro_id === r.id).length} ALVOS DISPONÍVEIS</span>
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

  // 2. ACTIVE ROUTE (Pastures List)
  if (!selectedPasture) {
    const routePastures = pastures.filter(p => p.retiro_id === selectedRetiro.id);
    const completedCount = routePastures.filter(p => {
       const target = getPastureTarget(p.id);
       return target.lotId && completedLotIds.has(target.lotId);
    }).length;

    return (
      <div style={styles.hudContainer}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button 
              onClick={() => {
                if (window.confirm('Deseja pausar a rota atual? O progresso será mantido para quando você voltar.')) {
                  setIsRouteActive(false);
                }
              }} 
              style={{ background: 'var(--white)', border: '1px solid var(--glass-border)', color: 'var(--primary-dark)', padding: '10px', borderRadius: '8px' }}
            >
              <ChevronLeft size={20} />
            </button>
            <div>
              <h1 style={styles.title}>{selectedRetiro.name}</h1>
              <div style={{ fontSize: '0.65rem', color: 'var(--primary-neon)', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Operação em Progresso • {completedCount}/{routePastures.length} Concluídos
              </div>
            </div>
          </div>
          
          <button 
            onClick={handleClearSession}
            style={{ padding: '8px 12px', borderRadius: '6px', background: 'rgba(179,128,83,0.1)', border: '1px solid var(--accent-brown)33', color: 'var(--accent-brown)', fontSize: '0.6rem', fontWeight: 800 }}
          >
            ENCERRAR ROTA
          </button>
        </div>

        {/* Progress HUD */}
         <div style={{ background: 'var(--white)', padding: '16px', borderRadius: '12px', marginBottom: '24px', border: '1px solid var(--glass-border)', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', fontWeight: 900, marginBottom: '8px' }}>
             <span>PROGRESSO DA ROTA</span>
             <span style={{ color: 'var(--primary-neon)' }}>{Math.round((completedCount/routePastures.length)*100)}%</span>
          </div>
           <div style={{ height: '8px', background: 'var(--main-bg)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--glass-border)' }}>
            <div style={{ height: '100%', background: 'var(--primary-neon)', width: `${(completedCount/routePastures.length)*100}%`, transition: 'width 0.5s cubic-bezier(0.4, 0, 0.2, 1)' }} />
          </div>
        </div>

        <div style={styles.pastureGrid}>
          {routePastures.map(p => {
            const target = getPastureTarget(p.id);
            const isDone = target.lotId && completedLotIds.has(target.lotId);
            return (
              <div key={p.id} style={styles.pastureNode(!!isDone)} onClick={() => handleSelectPasture(p)}>
                 <div style={{ background: isDone ? 'rgba(118,171,61,0.1)' : 'var(--main-bg)', padding: '12px', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
                  {isDone ? <CheckCircle2 size={24} color="var(--primary-neon)" /> : <BarChart3 size={24} color="#888" />}
                </div>
                <div style={{ fontWeight: 800, fontSize: '1rem' }}>{p.name}</div>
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
  const pastureTarget = getPastureTarget(selectedPasture.id);

  return (
    <div style={styles.hudContainer}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
        <button 
          onClick={() => {
            if (amountBags > 0 || cochoBeforePhoto || cochoAfterPhoto) {
              if (window.confirm('Deseja descartar as alterações neste pasto e voltar para a lista?')) {
                setSelectedPasture(null);
                setCochoBeforePhoto(null);
                setCochoAfterPhoto(null);
                setReservoirBeforePhoto(null);
                setReservoirAfterPhoto(null);
              }
            } else {
              setSelectedPasture(null);
            }
          }} 
          style={{ background: 'var(--white)', border: '1px solid var(--glass-border)', color: 'var(--primary-dark)', padding: '10px', borderRadius: '8px' }}
        >
          <ChevronLeft size={20} />
        </button>
        <div style={{ textAlign: 'right' }}>
           <h1 style={styles.title}>{selectedPasture.name}</h1>
           <span style={{ fontSize: '0.7rem', color: 'var(--primary-neon)', fontWeight: 900, letterSpacing: '0.1em' }}>HUD DE ABASTECIMENTO V1.0</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '24px' }}>
         <div style={{ background: 'var(--white)', padding: '16px', borderRadius: '12px', border: '1px solid var(--glass-border)', textAlign: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
            <span style={{ fontSize: '0.6rem', color: 'var(--support-green-light)', fontWeight: 900 }}>META CALCULADA</span>
            <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--primary-neon)' }}>{pastureTarget.bags} <small style={{ fontSize: '0.8rem' }}>SC</small></div>
         </div>
         <div style={{ background: 'var(--white)', padding: '16px', borderRadius: '12px', border: '1px solid var(--glass-border)', textAlign: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
            <span style={{ fontSize: '0.6rem', color: 'var(--support-green-light)', fontWeight: 900 }}>INPUT ATUAL</span>
           <div style={{ fontSize: '1.8rem', fontWeight: 900, color: amountBags !== pastureTarget.bags ? 'var(--accent-brown)' : 'var(--primary-neon)' }}>
             {amountBags} <small style={{ fontSize: '0.8rem' }}>SC</small>
           </div>
        </div>
      </div>

       <div style={{ background: 'var(--white)', border: '1px solid var(--glass-border)', borderRadius: '16px', padding: '24px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
        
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
            <CameraCapture label="" onCapture={setCochoBeforePhoto} initialValue={cochoBeforePhoto} />
          </div>
          <div>
            <span style={{ fontSize: '0.65rem', fontWeight: 900, color: '#76ab3d', marginBottom: '8px', display: 'block' }}>COCHO: DEPOIS</span>
            <CameraCapture label="" onCapture={setCochoAfterPhoto} initialValue={cochoAfterPhoto} />
          </div>
          <div>
            <span style={{ fontSize: '0.65rem', fontWeight: 900, color: '#76ab3d', marginBottom: '8px', display: 'block' }}>RES: ANTES</span>
            <CameraCapture label="" onCapture={setReservoirBeforePhoto} initialValue={reservoirBeforePhoto} />
          </div>
          <div>
            <span style={{ fontSize: '0.65rem', fontWeight: 900, color: '#76ab3d', marginBottom: '8px', display: 'block' }}>RES: DEPOIS</span>
            <CameraCapture label="" onCapture={setReservoirAfterPhoto} initialValue={reservoirAfterPhoto} />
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
