import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { addPendingDistribution, syncPendingData, getPendingDistributions, forceSyncPendingData } from '../lib/offlineSync';
import { cacheOfflineData, getCachedOfflineData, isDataStale, getCacheSummary } from '../lib/offlineCache';
import type { OfflineCacheKey } from '../lib/offlineCache';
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
  Wifi,
  Minus,
  Plus,
  History,
  Calendar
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
  
  // Fulfillment Form State (New simplified fields)
  const [cochoQuality, setCochoQuality] = useState<'good' | 'bad' | null>(null);
  const [hasReservoir, setHasReservoir] = useState<boolean>(false);
  const [reservoirBagsBefore, setReservoirBagsBefore] = useState<number>(0);
  const [reservoirBagsAdded, setReservoirBagsAdded] = useState<number>(0);
  const [cochoBagsAdded, setCochoBagsAdded] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  
  // Retroactive Mode (Admin only)
  const [isRetroactive, setIsRetroactive] = useState(false);
  const [retroactiveDate, setRetroactiveDate] = useState(new Date().toISOString().split('T')[0]);

  const [isSaving, setIsSaving] = useState(false);
  const [completedLotIds, setCompletedLotIds] = useState<Set<string>>(new Set());
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isCacheData, setIsCacheData] = useState(false);
  const [cacheInfo, setCacheInfo] = useState<string | null>(null);

  // Chave de contexto para isolamento de cache em campo
  const contextKey = profile?.role === 'foreman' 
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}` 
    : (profile?.role || 'guest');

  const loadCompletions = async (targetDate?: string) => {
    if (!profile) return;
    const pending = await getPendingDistributions();
    const completedSet = new Set<string>();
    
    // Filtra registros pendentes pela data alvo para não misturar progresso de dias diferentes
    const targetISO = targetDate || new Date().toISOString().split('T')[0];
    
    pending.forEach(p => {
      if (p.lot_id && p.delivery_date.startsWith(targetISO)) {
        completedSet.add(p.lot_id);
      }
    });

    if (navigator.onLine) {
      const d = targetDate ? new Date(targetDate + 'T00:00:00') : new Date();
      d.setHours(0, 0, 0, 0);
      const endD = new Date(d);
      endD.setHours(23, 59, 59, 999);

      let query = supabase
        .from('distributions')
        .select('lot_id')
        .gte('delivery_date', d.toISOString())
        .lte('delivery_date', endD.toISOString());
      
      // Se NÃO for modo retroativo, filtramos apenas os meus lançamentos
      if (!targetDate) {
        query = query.eq('delivered_by', profile.id);
      }

      const { data } = await query;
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
    loadCompletions(isRetroactive ? retroactiveDate : undefined);
    if (profile?.farm_id) loadOfflineData(profile.farm_id);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [profile, contextKey, isRetroactive, retroactiveDate]);

  const loadFreshData = async (farmId: string) => {
    try {
      // Configuração de filtros baseada no cargo
      const isForeman = profile?.role === 'foreman';
      const retiroIds = profile?.retiro_ids || [];

      let retirosQuery = supabase.from('retiros').select('*').eq('farm_id', farmId).order('name');
      let pasturesQuery = supabase.from('pastures').select('*, retiros!inner(*)').eq('retiros.farm_id', farmId).order('name');
      let lotsQuery = supabase.from('lots').select('*').eq('farm_id', farmId);

      if (isForeman && retiroIds.length > 0) {
        retirosQuery = retirosQuery.in('id', retiroIds);
        pasturesQuery = pasturesQuery.in('retiro_id', retiroIds);
        // Os lotes são filtrados indiretamente pelo pasto no frontend, 
        // mas aqui filtramos por ID de retiro se o backend suportar ou trazemos todos da fazenda (RLS filtrará)
        // Para garantir consistência extra com o que o capataz vê no resto do app:
        lotsQuery = lotsQuery.filter('pasture_id', 'in', 
          supabase.from('pastures').select('id').in('retiro_id', retiroIds)
        );
        // No entanto, as consultas de lots no Supabase JS não suportam subqueries complexas in-line facilmente sem RPC.
        // Vamos confiar no RLS da tabela 'lots' (que já implementamos) para filtrar os lotes do capataz.
      }

      const [fd, rd, pd, sd, ld] = await Promise.all([
        supabase.from('farms').select('*').eq('id', farmId).single(),
        retirosQuery,
        pasturesQuery,
        supabase.from('supplements').select('*').eq('farm_id', farmId),
        lotsQuery,
      ]);

      if (fd.data) { setFarm(fd.data as unknown as Farm); await cacheOfflineData('farm', fd.data); }
      if (rd.data) { 
        const sortedRetiros = [...rd.data].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
        setRetiros(sortedRetiros); 
        await cacheOfflineData('retiros', sortedRetiros as any, contextKey); 
      }
      if (pd.data) { setPastures(pd.data); await cacheOfflineData('pastures', pd.data as any, contextKey); }
      if (sd.data) { setSupplements(sd.data); await cacheOfflineData('supplements', sd.data as any, contextKey); }
      if (ld.data) { setLots(ld.data); await cacheOfflineData('lots', ld.data as any, contextKey); }
      setIsCacheData(false);
    } catch (err) {
      console.error('Error loading fresh data:', err);
    }
  };

  const loadOfflineData = async (farmId: string) => {
    const cacheKeys: OfflineCacheKey[] = ['farm', 'retiros', 'pastures', 'supplements', 'lots'];
    const staleFlags = await Promise.all(cacheKeys.map(k => {
      // 'farm' e 'supplements' podem ser compartilhados entre cargos para economizar espaço se desejar,
      // mas para isolamento total, 'retiros', 'pastures' e 'lots' devem ser contextuais.
      const ck = (k === 'farm' || k === 'supplements') ? undefined : contextKey;
      return isDataStale(k, 48 * 60 * 60 * 1000, ck);
    }));
    const allFresh = staleFlags.every(s => !s);

    if (allFresh && navigator.onLine) {
      await loadFreshData(farmId);
      return;
    }

    try {
      const [cachedFarm, cachedRetiros, cachedPastures, cachedSupplements, cachedLots] = await Promise.all([
        getCachedOfflineData<Farm>('farm'),
        getCachedOfflineData<Retiro[]>('retiros', contextKey),
        getCachedOfflineData<Pasture[]>('pastures', contextKey),
        getCachedOfflineData<Supplement[]>('supplements', contextKey),
        getCachedOfflineData<Lot[]>('lots', contextKey),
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

  const resetForm = () => {
    setCochoQuality(null);
    setHasReservoir(false);
    setReservoirBagsBefore(0);
    setReservoirBagsAdded(0);
    setCochoBagsAdded(0);
    setNotes('');
  };

  const handleSelectLot = (lot: Lot) => {
    setSelectedLot(lot);
    const target = getLotTarget(lot);
    setCochoBagsAdded(target.bags);
    resetForm();
  };

  const handleSaveFulfillment = async () => {
    if (!profile || !selectedRetiro || !selectedLot || isSaving) return;

    // Validation
    if (!cochoQuality) {
      showToast('Selecione a qualidade do cocho.', 'error');
      return;
    }
    if (cochoBagsAdded < 0) {
      showToast('Quantidade no cocho não pode ser negativa.', 'error');
      return;
    }
    if (cochoBagsAdded === 0 && (!hasReservoir || reservoirBagsAdded === 0)) {
      showToast('Adicione pelo menos algum saco no cocho ou no reservatório.', 'error');
      return;
    }
    if (hasReservoir && (reservoirBagsBefore === undefined || reservoirBagsBefore === null || Number.isNaN(reservoirBagsBefore) || reservoirBagsAdded === undefined || reservoirBagsAdded === null || Number.isNaN(reservoirBagsAdded) || reservoirBagsBefore < 0 || reservoirBagsAdded < 0)) {
      showToast('Preencha as quantidades do reservatório com valores válidos.', 'error');
      return;
    }

    setIsSaving(true);
    const operationId = crypto.randomUUID();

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
      const totalKg = (cochoBagsAdded + (hasReservoir ? reservoirBagsAdded : 0)) * bagWeight;
      
      const deliveryDate = isRetroactive 
        ? new Date(`${retroactiveDate}T12:00:00`).toISOString() 
        : new Date().toISOString();

      await addPendingDistribution({
        id,
        lot_id: lotId,
        amount_delivered_kg: totalKg,
        delivery_date: deliveryDate,
        cocho_quality: cochoQuality!,
        has_reservoir: hasReservoir,
        reservoir_bags_before: hasReservoir ? reservoirBagsBefore : undefined,
        reservoir_bags_added: hasReservoir ? reservoirBagsAdded : undefined,
        cocho_bags_added: cochoBagsAdded,
        notes: notes.trim() || null,
        latitude: lat ?? undefined,
        longitude: lng ?? undefined
      });

      if (navigator.onLine) {
        syncPendingData().catch(err => console.error('Background sync failed:', err));
      }
      
      resetForm();
      setSelectedLot(null);
      
      await loadCompletions(isRetroactive ? retroactiveDate : undefined);
      setIsSaving(false); 
      showToast('Abastecimento salvo com sucesso!', 'success');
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
      color: 'var(--text-primary)',
      fontFamily: 'var(--font-body)',
      padding: 'var(--padding-page-mobile)',
      paddingBottom: '120px'
    },
    header: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '24px',
      borderBottom: '1px solid var(--glass-border)',
      paddingBottom: '12px',
      gap: '16px',
      flexWrap: 'wrap' as const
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
    title: {
      fontSize: '1.4rem',
      fontFamily: 'var(--font-display)',
      fontWeight: 900,
      textTransform: 'uppercase' as const,
      letterSpacing: '0.15em',
      margin: 0,
      color: 'var(--text-primary)'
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
    }),
    toggleButton: (active: boolean, activeColor: string) => ({
      flex: 1,
      padding: '16px',
      borderRadius: '12px',
      border: active ? `2px solid ${activeColor}` : '1px solid var(--glass-border)',
      background: active ? `${activeColor}15` : 'var(--card-bg)',
      fontWeight: 800,
      fontSize: '0.9rem',
      color: active ? activeColor : 'var(--text-secondary)',
      cursor: 'pointer',
      transition: 'all 0.2s',
      fontFamily: 'var(--font-display)',
      textTransform: 'uppercase' as const,
      letterSpacing: '0.05em'
    }),
    sectionLabel: {
      fontSize: '0.7rem',
      fontWeight: 900,
      color: 'var(--primary-neon)',
      marginBottom: '12px',
      display: 'block',
      textTransform: 'uppercase' as const,
      letterSpacing: '0.1em'
    },
    numberInput: {
      flex: 1,
      background: 'var(--main-bg)',
      border: '1px solid var(--glass-border)',
      borderRadius: '8px',
      height: '60px',
      textAlign: 'center' as const,
      color: 'var(--text-primary)',
      fontSize: '1.5rem',
      fontWeight: 900,
      fontFamily: 'var(--font-display)'
    },
    numberButton: {
      width: '60px',
      height: '60px',
      borderRadius: '8px',
      background: 'var(--main-bg)',
      border: '1px solid var(--glass-border)',
      color: 'var(--text-primary)',
      fontSize: '1.5rem',
      fontWeight: 900,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  };

  // 1. SELECT RETIRO
  if (!selectedRetiro || !isRouteActive) {
    return (
      <div style={styles.hudContainer}>
        <div style={styles.header}>
          <div style={{ flex: '1 1 auto', minWidth: '200px' }}>
            <h1 style={styles.title}>LOGÍSTICA</h1>
            <span style={{ fontSize: '0.7rem', opacity: 0.6, fontWeight: 700, color: 'var(--text-primary)' }}>MÁXIMA AGRONEGÓCIOS • SISTEMA HUD</span>
            {isCacheData && cacheInfo && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px', fontSize: '0.6rem', color: 'var(--accent-brown)', fontWeight: 700 }}>
                <Database size={10} />
                {cacheInfo}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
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

        {/* MODO RETROATIVO - ADMIN ONLY */}
        {profile?.role === 'admin' && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            padding: '16px',
            background: isRetroactive ? 'rgba(179,128,83,0.1)' : 'rgba(118,171,61,0.05)',
            border: `1px solid ${isRetroactive ? 'var(--accent-brown)' : 'var(--primary-neon)'}44`,
            borderRadius: '16px',
            marginBottom: '24px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
            transition: 'all 0.3s ease'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ 
                  width: '36px', 
                  height: '36px', 
                  borderRadius: '18px', 
                  background: isRetroactive ? 'var(--accent-brown)' : 'var(--primary-neon)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff'
                }}>
                  <History size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 900, color: 'var(--text-primary)' }}>LANÇAMENTO RETROATIVO</div>
                  <div style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                    {isRetroactive ? 'Modo de correção ativado' : 'Apenas para administradores'}
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setIsRetroactive(!isRetroactive)}
                style={{
                  background: isRetroactive ? 'var(--accent-brown)' : 'transparent',
                  color: isRetroactive ? '#fff' : 'var(--text-secondary)',
                  border: isRetroactive ? 'none' : '1px solid var(--glass-border)',
                  padding: '6px 16px',
                  borderRadius: '20px',
                  fontSize: '0.7rem',
                  fontWeight: 900,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                {isRetroactive ? 'ATIVADO' : 'ATIVAR'}
              </button>
            </div>
            
            {isRetroactive && (
              <div style={{ 
                display: 'flex', 
                flexDirection: 'column',
                gap: '8px',
                paddingTop: '12px',
                borderTop: '1px solid var(--glass-border)'
              }}>
                <label style={{ fontSize: '0.65rem', fontWeight: 900, color: 'var(--accent-brown)', textTransform: 'uppercase' }}>Data do Abastecimento</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <Calendar size={20} color="var(--accent-brown)" />
                    <input 
                      type="date"
                      value={retroactiveDate}
                      max={new Date().toISOString().split('T')[0]}
                      onChange={(e) => setRetroactiveDate(e.target.value)}
                      style={{
                        flex: 1,
                        background: 'var(--white)',
                        border: '1px solid var(--accent-brown)33',
                        padding: '12px',
                        borderRadius: '8px',
                        fontSize: '1rem',
                        color: 'var(--text-primary)',
                        fontWeight: 800,
                        fontFamily: 'var(--font-display)',
                        outline: 'none'
                      }}
                    />
                </div>
              </div>
            )}
          </div>
        )}

        <h3 style={{ fontSize: '0.8rem', fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--primary-neon)', marginBottom: '16px', letterSpacing: '0.1em' }}>SELECIONE O SETOR DE OPERAÇÃO</h3>
        
        {retiros.map(r => (
          <div key={r.id} style={styles.card} onClick={() => handleSelectRetiro(r)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>{r.name}</h2>
                 <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 800 }}>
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
               <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '12px', fontWeight: 600 }}>
                Você está prestes a iniciar os lançamentos no setor <strong>{selectedRetiro.name}</strong>.
              </p>
              <button style={styles.btnStart} onClick={handleStartRoute}>
                CONFIRMAR INÍCIO <Play size={20} fill="#000" />
              </button>
              <button
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary, #888)', marginTop: '16px', fontWeight: 700, cursor: 'pointer' }}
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
    const routeLots = lots
      .filter(l => {
        const p = pastures.find(p => p.id === l.pasture_id);
        return p?.retiro_id === selectedRetiro.id;
      })
      .sort((a, b) => {
        const pastureA = pastures.find(p => p.id === a.pasture_id)?.name || '';
        const pastureB = pastures.find(p => p.id === b.pasture_id)?.name || '';
        // Natural sort: P1, P2, P10 em vez de P1, P10, P2
        return pastureA.localeCompare(pastureB, undefined, { numeric: true, sensitivity: 'base' });
      });

    const completedCount = routeLots.filter(l => completedLotIds.has(l.id)).length;

    return (
      <div style={styles.hudContainer}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
           <button onClick={() => setIsRouteActive(false)} style={{ background: 'var(--white)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)', padding: '10px', borderRadius: '8px' }}>
            <ChevronLeft size={20} />
          </button>
          <div>
            <h1 style={styles.title}>{selectedRetiro.name}</h1>
            <div style={{ fontSize: '0.65rem', color: 'var(--primary-neon)', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Operação em Progresso • {completedCount}/{routeLots.length} Concluídos
            </div>
          </div>
        </div>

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
                  <div style={{ color: 'var(--text-primary)', fontSize: '1.1rem' }}>{p?.name || 'PASTO'}</div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '0.65rem', textTransform: 'uppercase' }}>{l.name}</div>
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

  // 3. FULFILLMENT FORM (New simplified form)
  const lotTarget = getLotTarget(selectedLot);
  const pastureName = pastures.find(p => p.id === selectedLot.pasture_id)?.name || 'Pasto';

  return (
    <div style={styles.hudContainer}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
        <button onClick={() => setSelectedLot(null)} style={{ background: 'var(--white)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)', padding: '10px', borderRadius: '8px' }}>
          <ChevronLeft size={20} />
        </button>
        <div style={{ textAlign: 'right' }}>
           <h1 style={styles.title}>{pastureName}</h1>
           <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 900 }}>{selectedLot.name}</div>
           <span style={{ fontSize: '0.7rem', color: 'var(--primary-neon)', fontWeight: 900, letterSpacing: '0.1em' }}>ABASTECIMENTO</span>
        </div>
      </div>

      {/* Target vs Current */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '24px' }}>
         <div style={{ background: 'var(--white)', padding: '16px', borderRadius: '12px', border: '1px solid var(--glass-border)', textAlign: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
            <span style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', fontWeight: 900 }}>META CALCULADA</span>
            <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--primary-neon)' }}>{lotTarget.bags} <small style={{ fontSize: '0.8rem' }}>SC</small></div>
         </div>
         <div style={{ background: 'var(--white)', padding: '16px', borderRadius: '12px', border: '1px solid var(--glass-border)', textAlign: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
            <span style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', fontWeight: 900 }}>NO COCHO</span>
           <div style={{ fontSize: '1.8rem', fontWeight: 900, color: cochoBagsAdded !== lotTarget.bags ? 'var(--accent-brown)' : 'var(--primary-neon)' }}>
             {cochoBagsAdded} <small style={{ fontSize: '0.8rem' }}>SC</small>
           </div>
        </div>
      </div>

      {/* Lot Info */}
      <div style={{ background: 'var(--white)', border: '1px solid var(--glass-border)', borderRadius: '16px', padding: '24px', marginBottom: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
          <span style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--text-secondary)' }}>SUPLEMENTO</span>
          <span style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--text-primary)' }}>{supplements.find(s => s.id === selectedLot.supplement_id)?.name || '---'}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--text-secondary)' }}>REBANHO</span>
          <span style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--text-primary)' }}>{selectedLot.animal_count} CABEÇAS</span>
        </div>
      </div>

      {/* Main Form */}
      <div style={{ background: 'var(--white)', border: '1px solid var(--glass-border)', borderRadius: '16px', padding: '24px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
        
        {/* Cocho Quality */}
        <div style={{ marginBottom: '24px' }}>
           <label style={styles.sectionLabel}>QUALIDADE DO COCHO</label>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button 
                onClick={() => setCochoQuality('good')}
                style={styles.toggleButton(cochoQuality === 'good', 'var(--primary-neon)')}
              >
                BOA
              </button>
              <button 
                onClick={() => setCochoQuality('bad')}
                style={styles.toggleButton(cochoQuality === 'bad', 'var(--accent-brown)')}
              >
                RUIM
              </button>
            </div>
        </div>

        {/* Has Reservoir */}
        <div style={{ marginBottom: '24px' }}>
           <label style={styles.sectionLabel}>TEM RESERVATÓRIO?</label>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button 
                onClick={() => setHasReservoir(true)}
                style={styles.toggleButton(hasReservoir, 'var(--primary-neon)')}
              >
                SIM
              </button>
              <button 
                onClick={() => setHasReservoir(false)}
                style={styles.toggleButton(!hasReservoir, 'var(--text-secondary)')}
              >
                NÃO
              </button>
            </div>
        </div>

        {/* Reservoir Fields (Conditional) */}
        {hasReservoir && (
          <div style={{ 
            padding: '20px', 
            background: 'var(--main-bg)', 
            borderRadius: '12px',
            border: '1px solid var(--glass-border)',
            marginBottom: '24px'
          }}>
            <label style={{ ...styles.sectionLabel, color: 'var(--text-primary)', marginBottom: '16px' }}>SACOS NO RESERVATÓRIO</label>
            
            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>ANTES DO ABASTECIMENTO</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button 
                  onClick={() => setReservoirBagsBefore(Math.max(0, reservoirBagsBefore - 1))}
                  style={styles.numberButton}
                >
                  <Minus size={20} />
                </button>
                <input 
                  type="number" 
                  value={reservoirBagsBefore} 
                  onChange={e => setReservoirBagsBefore(parseInt(e.target.value) || 0)}
                  style={styles.numberInput}
                  min={0}
                />
                <button 
                  onClick={() => setReservoirBagsBefore(reservoirBagsBefore + 1)}
                  style={styles.numberButton}
                >
                  <Plus size={20} />
                </button>
              </div>
            </div>

            <div>
              <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>COLOCOU NO RESERVATÓRIO</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button 
                  onClick={() => setReservoirBagsAdded(Math.max(0, reservoirBagsAdded - 1))}
                  style={styles.numberButton}
                >
                  <Minus size={20} />
                </button>
                <input 
                  type="number" 
                  value={reservoirBagsAdded} 
                  onChange={e => setReservoirBagsAdded(parseInt(e.target.value) || 0)}
                  style={styles.numberInput}
                  min={0}
                />
                <button 
                  onClick={() => setReservoirBagsAdded(reservoirBagsAdded + 1)}
                  style={styles.numberButton}
                >
                  <Plus size={20} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Cocho Bags Added */}
        <div style={{ marginBottom: '32px' }}>
          <label style={styles.sectionLabel}>QUANTIDADE NO COCHO (SACOS)</label>
           <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
             <button 
               onClick={() => setCochoBagsAdded(Math.max(0, cochoBagsAdded - 1))}
               style={styles.numberButton}
             >
               <Minus size={20} />
             </button>
             <input 
               type="number" 
               value={cochoBagsAdded} 
               onChange={e => setCochoBagsAdded(parseInt(e.target.value) || 0)}
               style={styles.numberInput}
               min={0}
             />
             <button 
               onClick={() => setCochoBagsAdded(cochoBagsAdded + 1)}
               style={styles.numberButton}
             >
               <Plus size={20} />
             </button>
           </div>
        </div>

        {/* Observação */}
        <div style={{ marginBottom: '32px' }}>
          <label style={styles.sectionLabel}>OBSERVAÇÃO (OPCIONAL)</label>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Ex: cocho danificado, animal doente, falta de acesso..."
            maxLength={500}
            rows={3}
            style={{
              width: '100%',
              background: 'var(--main-bg)',
              border: '1px solid var(--glass-border)',
              borderRadius: '12px',
              padding: '16px',
              color: 'var(--text-primary)',
              fontSize: '0.9rem',
              fontFamily: 'var(--font-body)',
              fontWeight: 600,
              resize: 'vertical',
              minHeight: '80px',
              outline: 'none',
              lineHeight: '1.5',
              boxSizing: 'border-box',
              transition: 'border-color 0.2s'
            }}
            onFocus={e => { e.target.style.borderColor = 'var(--primary-neon)'; }}
            onBlur={e => { e.target.style.borderColor = 'var(--glass-border)'; }}
          />
          {notes.length > 0 && (
            <div style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', textAlign: 'right', marginTop: '4px', fontWeight: 700 }}>
              {notes.length}/500
            </div>
          )}
        </div>

        {/* Save Button */}
        <button 
          onClick={handleSaveFulfillment}
          disabled={isSaving}
          style={{ 
            width: '100%', padding: '20px', borderRadius: '12px', background: '#76ab3d', 
            color: '#000', border: 'none', fontWeight: 900, fontSize: '1.1rem', 
            cursor: isSaving ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', 
            justifyContent: 'center', gap: '12px', opacity: isSaving ? 0.7 : 1,
            fontFamily: 'var(--font-display)',
            textTransform: 'uppercase',
            letterSpacing: '0.1em'
          }}
        >
          {isSaving ? <RefreshCw size={24} className="spin" /> : <CheckCircle2 size={24} />}
          {isSaving ? 'SALVANDO...' : 'CONCLUIR ABASTECIMENTO'}
        </button>
      </div>

      {/* GPS Info */}
      <div style={{ marginTop: '24px', padding: '16px', background: 'rgba(118,171,61,0.05)', borderRadius: '12px', fontSize: '0.75rem', color: 'var(--text-secondary, #888)', display: 'flex', gap: '12px' }}>
        <Info size={16} />
        <div>
          <strong>GPS Auditoria:</strong> Localização capturada automaticamente no salvamento. Certifique-se de estar próximo ao cocho.
        </div>
      </div>
    </div>
  );
};

export default FieldMode;
