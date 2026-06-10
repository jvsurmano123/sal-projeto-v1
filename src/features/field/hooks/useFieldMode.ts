import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import {
  addPendingDistribution,
  syncPendingData,
  getPendingDistributions,
  forceSyncPendingData,
} from '@/lib/offlineSync';
import {
  cacheOfflineData,
  getCachedOfflineData,
  isDataStale,
  getCacheSummary,
} from '@/lib/offlineCache';
import type { OfflineCacheKey } from '@/lib/offlineCache';
import { toast } from 'sonner';
import type { Retiro, Pasture, Profile, Supplement, Lot, Farm } from '@/types';

interface UseFieldModeReturn {
  state: {
    farm: Farm | null;
    retiros: Retiro[];
    pastures: Pasture[];
    supplements: Supplement[];
    lots: Lot[];
    selectedRetiro: Retiro | null;
    showConfirmModal: boolean;
    isRouteActive: boolean;
    selectedLot: Lot | null;
    completedLotIds: Set<string>;
    isOnline: boolean;
    isCacheData: boolean;
    cacheInfo: string | null;
    isRetroactive: boolean;
    retroactiveDate: string;
    isSaving: boolean;
    // Form state
    cochoQuality: 'good' | 'bad' | null;
    hasReservoir: boolean;
    reservoirBagsBefore: number;
    reservoirBagsAdded: number;
    cochoBagsAdded: number;
    notes: string;
  };
  actions: {
    loadOfflineData: (farmId: string) => Promise<void>;
    loadFreshData: (farmId: string) => Promise<void>;
    loadCompletions: (targetDate?: string) => Promise<void>;
    handleSelectRetiro: (retiro: Retiro) => void;
    handleStartRoute: () => void;
    handleSelectLot: (lot: Lot) => void;
    handleCancelRetiro: () => void;
    handleBackToRoute: () => void;
    handleBackToLots: () => void;
    resetForm: () => void;
    handleSaveFulfillment: () => Promise<void>;
    handleForceSync: () => Promise<void>;
    setIsRetroactive: (value: boolean) => void;
    setRetroactiveDate: (value: string) => void;
    setCochoQuality: (value: 'good' | 'bad' | null) => void;
    setHasReservoir: (value: boolean) => void;
    setReservoirBagsBefore: (value: number) => void;
    setReservoirBagsAdded: (value: number) => void;
    setCochoBagsAdded: (value: number) => void;
    setNotes: (value: string) => void;
  };
  computed: {
    contextKey: string;
    routeLots: Lot[];
    completedCount: number;
    lotTarget: { bags: number; kg: number } | null;
    pastureName: string;
  };
}

export function useFieldMode(profile: Profile | null): UseFieldModeReturn {
  // ── Data State ──
  const [farm, setFarm] = useState<Farm | null>(null);
  const [retiros, setRetiros] = useState<Retiro[]>([]);
  const [pastures, setPastures] = useState<Pasture[]>([]);
  const [supplements, setSupplements] = useState<Supplement[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);

  // ── Navigation State ──
  const [selectedRetiro, setSelectedRetiro] = useState<Retiro | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isRouteActive, setIsRouteActive] = useState(false);
  const [selectedLot, setSelectedLot] = useState<Lot | null>(null);

  // ── Form State ──
  const [cochoQuality, setCochoQuality] = useState<'good' | 'bad' | null>(null);
  const [hasReservoir, setHasReservoir] = useState<boolean>(false);
  const [reservoirBagsBefore, setReservoirBagsBefore] = useState<number>(0);
  const [reservoirBagsAdded, setReservoirBagsAdded] = useState<number>(0);
  const [cochoBagsAdded, setCochoBagsAdded] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');

  // ── Retroactive Mode (Admin only) ──
  const [isRetroactive, setIsRetroactive] = useState(false);
  const [retroactiveDate, setRetroactiveDate] = useState(
    new Date().toISOString().split('T')[0]
  );

  // ── Sync & Cache State ──
  const [isSaving, setIsSaving] = useState(false);
  const [completedLotIds, setCompletedLotIds] = useState<Set<string>>(new Set());
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isCacheData, setIsCacheData] = useState(false);
  const [cacheInfo, setCacheInfo] = useState<string | null>(null);

  // ── Context Key for cache isolation ──
  const contextKey =
    profile?.role === 'foreman'
      ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}`
      : profile?.role || 'guest';

  // ── Computed: Route Lots ──
  const routeLots =
    selectedRetiro && isRouteActive
      ? lots
          .filter((l) => {
            const p = pastures.find((p) => p.id === l.pasture_id);
            return p?.retiro_id === selectedRetiro.id;
          })
          .sort((a, b) => {
            const pastureA =
              pastures.find((p) => p.id === a.pasture_id)?.name || '';
            const pastureB =
              pastures.find((p) => p.id === b.pasture_id)?.name || '';
            return pastureA.localeCompare(pastureB, undefined, {
              numeric: true,
              sensitivity: 'base',
            });
          })
      : [];

  const completedCount = routeLots.filter((l) => completedLotIds.has(l.id)).length;

  // ── Computed: Lot Target ──
  const lotTarget = selectedLot
    ? getLotTarget(selectedLot)
    : null;

  const pastureName =
    selectedLot
      ? pastures.find((p) => p.id === selectedLot.pasture_id)?.name || 'Pasto'
      : '';

  // ── Helper: Calculate lot target ──
  function getLotTarget(lot: Lot): { bags: number; kg: number } {
    const supplement = supplements.find((s) => s.id === lot.supplement_id);
    const consumption = supplement?.consumption_g_day || 0;
    const dailyKg = (lot.animal_count * consumption) / 1000;
    const totalTargetKg = dailyKg * 7;
    const bagWeight = farm?.bag_weight_kg || 30;
    return {
      bags: Math.ceil(totalTargetKg / bagWeight),
      kg: totalTargetKg,
    };
  }

  // ── Load Completions ──
  const loadCompletions = useCallback(
    async (targetDate?: string) => {
      if (!profile) return;
      const pending = await getPendingDistributions();
      const completedSet = new Set<string>();
      const targetISO = targetDate || new Date().toISOString().split('T')[0];

      pending.forEach((p) => {
        if (p.lot_id && p.delivery_date?.startsWith(targetISO)) {
          completedSet.add(p.lot_id);
        }
      });

      if (navigator.onLine) {
        const d = targetDate
          ? new Date(targetDate + 'T00:00:00')
          : new Date();
        d.setHours(0, 0, 0, 0);
        const endD = new Date(d);
        endD.setHours(23, 59, 59, 999);

        let query = supabase
          .from('distributions')
          .select('lot_id')
          .gte('delivery_date', d.toISOString())
          .lte('delivery_date', endD.toISOString());

        if (!targetDate) {
          query = query.eq('delivered_by', profile.id);
        }

        const { data } = await query;
        if (data) data.forEach((d) => { if (d.lot_id) completedSet.add(d.lot_id); });
      }
      setCompletedLotIds(completedSet);
    },
    [profile]
  );

  // ── Load Fresh Data ──
  const loadFreshData = useCallback(
    async (farmId: string) => {
      try {
        const isForeman = profile?.role === 'foreman';
        const retiroIds = profile?.retiro_ids || [];

        let retirosQuery = supabase
          .from('retiros')
          .select('*')
          .eq('farm_id', farmId)
          .order('name');
        let pasturesQuery = supabase
          .from('pastures')
          .select('*, retiros!inner(*)')
          .eq('retiros.farm_id', farmId)
          .order('name');
        let lotsQuery = supabase.from('lots').select('*').eq('farm_id', farmId);

        if (isForeman && retiroIds.length > 0) {
          retirosQuery = retirosQuery.in('id', retiroIds);
          pasturesQuery = pasturesQuery.in('retiro_id', retiroIds);
          lotsQuery = lotsQuery.filter(
            'pasture_id',
            'in',
            supabase.from('pastures').select('id').in('retiro_id', retiroIds)
          );
        }

        const [fd, rd, pd, sd, ld] = await Promise.all([
          supabase.from('farms').select('*').eq('id', farmId).single(),
          retirosQuery,
          pasturesQuery,
          supabase.from('supplements').select('*').eq('farm_id', farmId),
          lotsQuery,
        ]);

        if (fd.data) {
          setFarm(fd.data as unknown as Farm);
          await cacheOfflineData('farm', fd.data);
        }
        if (rd.data) {
          const sortedRetiros = [...rd.data].sort((a, b) =>
            a.name.localeCompare(b.name, undefined, {
              numeric: true,
              sensitivity: 'base',
            })
          );
          setRetiros(sortedRetiros);
          await cacheOfflineData('retiros', sortedRetiros as any, contextKey);
        }
        if (pd.data) {
          setPastures(pd.data);
          await cacheOfflineData('pastures', pd.data as any, contextKey);
        }
        if (sd.data) {
          setSupplements(sd.data);
          await cacheOfflineData('supplements', sd.data as any, contextKey);
        }
        if (ld.data) {
          setLots(ld.data);
          await cacheOfflineData('lots', ld.data as any, contextKey);
        }
        setIsCacheData(false);
      } catch (err) {
        console.error('Error loading fresh data:', err);
      }
    },
    [profile, contextKey]
  );

  // ── Load Offline Data ──
  const loadOfflineData = useCallback(
    async (farmId: string) => {
      const cacheKeys: OfflineCacheKey[] = [
        'farm',
        'retiros',
        'pastures',
        'supplements',
        'lots',
      ];
      const staleFlags = await Promise.all(
        cacheKeys.map((k) => {
          const ck =
            k === 'farm' || k === 'supplements' ? undefined : contextKey;
          return isDataStale(k, 48 * 60 * 60 * 1000, ck);
        })
      );
      const allFresh = staleFlags.every((s) => !s);

      if (allFresh && navigator.onLine) {
        await loadFreshData(farmId);
        return;
      }

      try {
        const [
          cachedFarm,
          cachedRetiros,
          cachedPastures,
          cachedSupplements,
          cachedLots,
        ] = await Promise.all([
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
            const oldest = summary.reduce((min, s) =>
              s.age < min.age ? s : min, summary[0]
            );
            setCacheInfo(`Dados cacheados: ${oldest.age}`);
          }
        }

        if (navigator.onLine && !allFresh) {
          await loadFreshData(farmId);
        }
      } catch (err) {
        console.error('Error loading offline data:', err);
        toast.error('Erro ao carregar dados offline.');
      }
    },
    [contextKey, loadFreshData]
  );

  // ── Effects: Online/Offline Listeners + Data Loading ──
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
  }, [profile, contextKey, isRetroactive, retroactiveDate, loadCompletions, loadFreshData, loadOfflineData]);

  // ── Actions ──
  const handleSelectRetiro = (retiro: Retiro) => {
    setSelectedRetiro(retiro);
    setShowConfirmModal(true);
  };

  const handleStartRoute = () => {
    setIsRouteActive(true);
    setShowConfirmModal(false);
  };

  const handleCancelRetiro = () => {
    setShowConfirmModal(false);
    setSelectedRetiro(null);
  };

  const handleBackToRoute = () => {
    setIsRouteActive(false);
  };

  const handleBackToLots = () => {
    setSelectedLot(null);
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

  const handleForceSync = async () => {
    const result = await forceSyncPendingData();
    if (result.synced > 0) {
      toast.success(`${result.synced} registros sincronizados!`);
    } else if (result.total > 0) {
      toast.info('Nenhum registro pronto para sincronizar.');
    } else {
      toast.info('Nenhum registro pendente.');
    }
  };

  const handleSaveFulfillment = async () => {
    if (!profile || !selectedRetiro || !selectedLot || isSaving) return;

    // Validation
    if (!cochoQuality) {
      toast.error('Selecione a qualidade do cocho.');
      return;
    }
    if (cochoBagsAdded < 0) {
      toast.error('Quantidade no cocho não pode ser negativa.');
      return;
    }
    if (
      cochoBagsAdded === 0 &&
      (!hasReservoir || reservoirBagsAdded === 0)
    ) {
      toast.error(
        'Adicione pelo menos algum saco no cocho ou no reservatório.'
      );
      return;
    }
    if (
      hasReservoir &&
      (reservoirBagsBefore === undefined ||
        reservoirBagsBefore === null ||
        Number.isNaN(reservoirBagsBefore) ||
        reservoirBagsAdded === undefined ||
        reservoirBagsAdded === null ||
        Number.isNaN(reservoirBagsAdded) ||
        reservoirBagsBefore < 0 ||
        reservoirBagsAdded < 0)
    ) {
      toast.error(
        'Preencha as quantidades do reservatório com valores válidos.'
      );
      return;
    }

    setIsSaving(true);
    const operationId = crypto.randomUUID();

    if (!navigator.geolocation) {
      toast.info('GPS não suportado. Salvando sem localização.');
      await finalizeSaving(selectedLot.id, null, null, operationId);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (p) => {
        await finalizeSaving(
          selectedLot.id,
          p.coords.latitude,
          p.coords.longitude,
          operationId
        );
      },
      () => {
        toast.info(
          'GPS indisponível. Salvando sem localização para auditoria.'
        );
        finalizeSaving(selectedLot.id, null, null, operationId);
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const finalizeSaving = async (
    lotId: string,
    lat: number | null,
    lng: number | null,
    id: string
  ) => {
    try {
      const bagWeight = farm?.bag_weight_kg || 30;
      const totalKg =
        (cochoBagsAdded + (hasReservoir ? reservoirBagsAdded : 0)) * bagWeight;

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
        reservoir_bags_before: hasReservoir
          ? reservoirBagsBefore
          : undefined,
        reservoir_bags_added: hasReservoir
          ? reservoirBagsAdded
          : undefined,
        cocho_bags_added: cochoBagsAdded,
        notes: notes.trim() || null,
        latitude: lat ?? undefined,
        longitude: lng ?? undefined,
      });

      if (navigator.onLine) {
        syncPendingData().catch((err) =>
          console.error('Background sync failed:', err)
        );
      }

      resetForm();
      setSelectedLot(null);

      await loadCompletions(isRetroactive ? retroactiveDate : undefined);
      setIsSaving(false);
      toast.success('Abastecimento salvo com sucesso!');
    } catch (err) {
      console.error('Error saving distribution:', err);
      toast.error('Erro ao salvar no dispositivo. Tente novamente.');
      setIsSaving(false);
    }
  };

  return {
    state: {
      farm,
      retiros,
      pastures,
      supplements,
      lots,
      selectedRetiro,
      showConfirmModal,
      isRouteActive,
      selectedLot,
      completedLotIds,
      isOnline,
      isCacheData,
      cacheInfo,
      isRetroactive,
      retroactiveDate,
      isSaving,
      cochoQuality,
      hasReservoir,
      reservoirBagsBefore,
      reservoirBagsAdded,
      cochoBagsAdded,
      notes,
    },
    actions: {
      loadOfflineData,
      loadFreshData,
      loadCompletions,
      handleSelectRetiro,
      handleStartRoute,
      handleSelectLot,
      handleCancelRetiro,
      handleBackToRoute,
      handleBackToLots,
      resetForm,
      handleSaveFulfillment,
      handleForceSync,
      setIsRetroactive,
      setRetroactiveDate,
      setCochoQuality,
      setHasReservoir,
      setReservoirBagsBefore,
      setReservoirBagsAdded,
      setCochoBagsAdded,
      setNotes,
    },
    computed: {
      contextKey,
      routeLots,
      completedCount,
      lotTarget,
      pastureName,
    },
  };
}
