import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import {
  assinarPendencias,
  contarPendencias,
  enfileirar,
  EVENTO_DADOS_ENVIADOS,
  listarPendencias,
  processarAgora,
} from '@/lib/outbox';
import {
  validarAbastecimento,
  type PayloadAbastecimento,
} from '@/lib/outbox/executores/campoETransferencia';
import { mensagemAoSalvar, mensagemDeErroAoSalvar } from '@/lib/outbox/mensagensAoSalvar';
import { toast } from 'sonner';
import type { Retiro, Pasture, Profile, Supplement, Lot, Farm } from '@/types';
import {
  buscarDadosDoCampo,
  contextoCacheCampo,
  lerDadosDoCampoEmCache,
} from '../services/dadosCampo';
import type { DadosCampo, PerfilCampo } from '../services/dadosCampo';
import {
  calcularMetaDoLote,
  dataLocalISO,
  intervaloDoDia,
  montarStatusEntregas,
  obterLocalizacao,
  pesoDoSaco,
} from '../lib/rotaCampo';
import type { StatusEntrega } from '../lib/rotaCampo';

/** Tempo máximo esperando o GPS antes de salvar sem localização. */
const GPS_TIMEOUT_MS = 10000;

export const AVISO_SEM_PESO_SACO =
  'O peso do saco desta fazenda ainda não foi carregado. Conecte-se à internet uma vez para baixar os dados da fazenda antes de lançar.';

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
    /** Lotes com entrega registrada no dia (enviada OU aguardando envio). */
    completedLotIds: Set<string>;
    /** Situação da entrega de cada lote no dia: pendente de envio, enviado ou falhou. */
    statusEntregas: Map<string, StatusEntrega>;
    /** Lançamentos guardados no aparelho, ainda tentando subir (outbox: `aguardando`). */
    pendentesEnvio: number;
    /** Lançamentos que o servidor recusou e aguardam decisão (outbox: `comProblema`). */
    falhasEnvio: number;
    isOnline: boolean;
    isCacheData: boolean;
    cacheInfo: string | null;
    isRetroactive: boolean;
    retroactiveDate: string;
    isSaving: boolean;
    /** Peso do saco da fazenda; `null` enquanto não carregou. */
    pesoSaco: number | null;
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
    getLotTarget: (lot: Lot) => { bags: number; kg: number };
  };
}

function formatarSalvoEm(ms: number): string {
  const d = new Date(ms);
  const dia = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `Dados salvos em ${dia} ${hora}`;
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
  const [retroactiveDate, setRetroactiveDate] = useState(() => dataLocalISO());

  // ── Sync & Cache State ──
  const [isSaving, setIsSaving] = useState(false);
  const [statusEntregas, setStatusEntregas] = useState<Map<string, StatusEntrega>>(new Map());
  const [pendentesEnvio, setPendentesEnvio] = useState(0);
  const [falhasEnvio, setFalhasEnvio] = useState(0);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isCacheData, setIsCacheData] = useState(false);
  const [cacheInfo, setCacheInfo] = useState<string | null>(null);

  // ── Perfil (só os campos que importam, para os efeitos não rodarem à toa) ──
  const userId = profile?.id ?? null;
  const role = profile?.role ?? null;
  const farmId = profile?.farm_id ?? null;
  const retiroKey = (profile?.retiro_ids ?? []).join(',');
  const perfilCampo = useMemo<PerfilCampo | null>(
    () =>
      userId && role
        ? {
            id: userId,
            role,
            farm_id: farmId,
            retiro_ids: retiroKey ? retiroKey.split(',') : [],
          }
        : null,
    [userId, role, farmId, retiroKey],
  );

  // ── Context Key: cache isolado por fazenda + usuário ──
  const contextKey = farmId && userId ? contextoCacheCampo(farmId, userId) : 'guest';

  /** Dia (local) cujas entregas a rota mostra. */
  const diaAlvo = isRetroactive ? retroactiveDate : undefined;

  // ── Peso do saco: só o da fazenda certa, nunca um chute ──
  const pesoSaco = farm && (!farmId || farm.id === farmId) ? pesoDoSaco(farm) : null;

  const getLotTarget = useCallback(
    (lot: Lot) => calcularMetaDoLote(lot, supplements, pesoSaco),
    [supplements, pesoSaco],
  );

  // ── Computed: Route Lots ──
  const routeLots = useMemo(() => {
    if (!selectedRetiro || !isRouteActive) return [];
    const pastoPorId = new Map(pastures.map((p) => [p.id, p]));
    return lots
      .filter((l) => l.pasture_id && pastoPorId.get(l.pasture_id)?.retiro_id === selectedRetiro.id)
      .sort((a, b) => {
        const pastureA = (a.pasture_id && pastoPorId.get(a.pasture_id)?.name) || '';
        const pastureB = (b.pasture_id && pastoPorId.get(b.pasture_id)?.name) || '';
        return pastureA.localeCompare(pastureB, undefined, { numeric: true, sensitivity: 'base' });
      });
  }, [selectedRetiro, isRouteActive, lots, pastures]);

  const completedLotIds = useMemo(() => {
    const set = new Set<string>();
    statusEntregas.forEach((status, lotId) => {
      if (status === 'pendente' || status === 'enviado') set.add(lotId);
    });
    return set;
  }, [statusEntregas]);

  const completedCount = routeLots.filter((l) => completedLotIds.has(l.id)).length;

  // ── Computed: Lot Target ──
  const lotTarget = selectedLot ? getLotTarget(selectedLot) : null;

  const pastureName = selectedLot
    ? pastures.find((p) => p.id === selectedLot.pasture_id)?.name || 'Pasto'
    : '';

  const aplicarDados = useCallback((dados: Partial<DadosCampo>) => {
    if (dados.farm !== undefined) setFarm(dados.farm);
    if (dados.retiros) setRetiros(dados.retiros);
    if (dados.pastures) setPastures(dados.pastures);
    if (dados.supplements) setSupplements(dados.supplements);
    if (dados.lots) setLots(dados.lots);
  }, []);

  // ── Load Completions ──
  /** Entregas confirmadas no servidor no último dia consultado (para usar offline). */
  const enviadosRef = useRef<{ dia: string; lotIds: string[] } | null>(null);

  const loadCompletions = useCallback(
    async (targetDate?: string) => {
      if (!userId) return;
      const dia = targetDate || dataLocalISO();
      try {
        // Abastecimentos ainda no aparelho: tentando subir ou recusados.
        const itens = (await listarPendencias()).filter((i) => i.tipo === 'abastecimento');
        const pendentes = itens
          .filter((i) => i.estado !== 'falhou')
          .map((i) => i.payload as PayloadAbastecimento);
        const falhas = itens
          .filter((i) => i.estado === 'falhou')
          .map((i) => i.payload as PayloadAbastecimento);

        let enviados =
          enviadosRef.current?.dia === dia ? enviadosRef.current.lotIds : [];

        if (navigator.onLine && farmId) {
          // Entregas de QUALQUER usuário (dois tratadores no mesmo retiro
          // precisam ver a entrega um do outro), só desta fazenda.
          const { inicio, fim } = intervaloDoDia(dia);
          const { data, error } = await supabase
            .from('distributions')
            .select('lot_id, lots!inner(farm_id)')
            .eq('lots.farm_id', farmId)
            .gte('delivery_date', inicio)
            .lte('delivery_date', fim);
          if (error) {
            console.warn('[Campo] Erro ao consultar entregas do dia:', error);
            toast.warning('Não foi possível conferir no servidor as entregas do dia.', {
              id: 'campo-entregas-erro',
            });
          } else {
            enviados = (data ?? [])
              .map((d: { lot_id: string | null }) => d.lot_id)
              .filter((id): id is string => !!id);
            enviadosRef.current = { dia, lotIds: enviados };
          }
        }

        setStatusEntregas(
          montarStatusEntregas({
            diaISO: dia,
            pendentes,
            falhas,
            enviados,
          }),
        );
      } catch (err) {
        console.error('[Campo] Erro ao carregar entregas do dia:', err);
      }
    },
    [userId, farmId],
  );

  // ── Load Fresh Data ──
  const loadFreshData = useCallback(
    async (targetFarmId: string) => {
      if (!perfilCampo) return;
      try {
        const { dados, erros } = await buscarDadosDoCampo(targetFarmId, perfilCampo);
        aplicarDados(dados);
        const chavesComErro = Object.keys(erros);
        if (chavesComErro.length === 0) {
          setIsCacheData(false);
          setCacheInfo(null);
        } else {
          console.warn('[Campo] Dados que não atualizaram:', erros);
          toast.warning('Parte dos dados do campo não atualizou. Usando os dados salvos no aparelho.', {
            id: 'campo-dados-erro',
          });
        }
      } catch (err) {
        console.error('[Campo] Erro ao carregar dados do servidor:', err);
      }
    },
    [perfilCampo, aplicarDados],
  );

  // ── Load Offline Data ──
  const loadOfflineData = useCallback(
    async (targetFarmId: string) => {
      if (!userId) return;
      try {
        const { dados, salvoEm } = await lerDadosDoCampoEmCache(targetFarmId, userId);
        // Substitui tudo (inclusive o que não está no cache): ao trocar de
        // fazenda/usuário não pode sobrar rota da anterior na tela.
        aplicarDados({
          farm: dados.farm ?? null,
          retiros: dados.retiros ?? [],
          pastures: dados.pastures ?? [],
          supplements: dados.supplements ?? [],
          lots: dados.lots ?? [],
        });
        if (Object.keys(dados).length > 0) {
          setIsCacheData(true);
          setCacheInfo(salvoEm ? formatarSalvoEm(salvoEm) : null);
        }
      } catch (err) {
        console.error('[Campo] Erro ao ler dados salvos:', err);
      }

      if (navigator.onLine && targetFarmId) {
        await loadFreshData(targetFarmId);
      }
    },
    [userId, aplicarDados, loadFreshData],
  );

  const atualizarContagens = useCallback(async () => {
    try {
      const resumo = await contarPendencias();
      setPendentesEnvio(resumo.aguardando);
      setFalhasEnvio(resumo.comProblema);
    } catch {
      /* silencioso */
    }
  }, []);

  // ── Efeito 1: dados da rota (uma vez por fazenda/usuário) ──
  useEffect(() => {
    if (farmId) loadOfflineData(farmId);
  }, [farmId, loadOfflineData]);

  // ── Efeito 2: entregas do dia (só 1 consulta; não recarrega a rota) ──
  useEffect(() => {
    loadCompletions(diaAlvo);
  }, [loadCompletions, diaAlvo]);

  // ── Efeito 3: conectividade. O envio da fila no `online` é feito pelo App;
  //    aqui só atualizamos a tela. ──
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (farmId) loadFreshData(farmId);
      loadCompletions(diaAlvo);
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [farmId, diaAlvo, loadFreshData, loadCompletions]);

  // ── Efeito 4: outbox mudou (enfileirou, enviou, falhou) → contagens e status ──
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const agendar = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        loadCompletions(diaAlvo);
      }, 400);
    };
    atualizarContagens();
    let cancelar: () => void = () => {};
    try {
      cancelar = assinarPendencias((resumo) => {
        setPendentesEnvio(resumo.aguardando);
        setFalhasEnvio(resumo.comProblema);
        agendar();
      });
    } catch (err) {
      console.error('[Campo] Não foi possível acompanhar as pendências:', err);
    }
    window.addEventListener(EVENTO_DADOS_ENVIADOS, agendar);
    return () => {
      if (timer) clearTimeout(timer);
      cancelar();
      window.removeEventListener(EVENTO_DADOS_ENVIADOS, agendar);
    };
  }, [diaAlvo, loadCompletions, atualizarContagens]);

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
    // Limpa o formulário ANTES de sugerir a meta; na ordem inversa a meta era zerada.
    resetForm();
    setSelectedLot(lot);
    setCochoBagsAdded(getLotTarget(lot).bags);
  };

  const handleForceSync = async () => {
    if (!navigator.onLine) {
      toast.info('Sem internet. Os registros serão enviados quando houver sinal.');
      return;
    }
    try {
      const antes = await contarPendencias();
      if (antes.aguardando === 0) {
        toast.info('Nenhum registro pendente.');
        return;
      }
      await processarAgora();
      const depois = await contarPendencias();
      // Recusados saem de "aguardando" mas não foram enviados.
      const enviados = Math.max(
        0,
        antes.aguardando - depois.aguardando - Math.max(0, depois.comProblema - antes.comProblema),
      );
      setPendentesEnvio(depois.aguardando);
      setFalhasEnvio(depois.comProblema);
      if (enviados > 0) {
        toast.success(`${enviados} ${enviados === 1 ? 'registro enviado' : 'registros enviados'}!`);
      } else {
        toast.info('Nenhum registro foi enviado agora. Eles continuam guardados no aparelho.');
      }
    } catch (err) {
      console.error('[Campo] Erro ao enviar pendências:', err);
      toast.error('Não foi possível enviar agora. Os registros continuam guardados no aparelho.');
    } finally {
      await loadCompletions(diaAlvo);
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
    if (cochoBagsAdded === 0 && (!hasReservoir || reservoirBagsAdded === 0)) {
      toast.error('Adicione pelo menos algum saco no cocho ou no reservatório.');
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
      toast.error('Preencha as quantidades do reservatório com valores válidos.');
      return;
    }
    // Sem o peso do saco da fazenda, os kg sairiam errados: bloqueia.
    if (!pesoSaco) {
      toast.error(AVISO_SEM_PESO_SACO);
      return;
    }

    setIsSaving(true);
    try {
      const local = await obterLocalizacao(GPS_TIMEOUT_MS);
      if (!local) {
        toast.info('GPS indisponível. Salvando sem localização.');
      }
      await finalizeSaving(selectedLot.id, pesoSaco, local?.latitude ?? null, local?.longitude ?? null);
    } finally {
      setIsSaving(false);
    }
  };

  const finalizeSaving = async (
    lotId: string,
    bagWeight: number,
    lat: number | null,
    lng: number | null,
  ) => {
    try {
      const totalKg = (cochoBagsAdded + (hasReservoir ? reservoirBagsAdded : 0)) * bagWeight;

      const deliveryDate = isRetroactive
        ? new Date(`${retroactiveDate}T12:00:00`).toISOString()
        : new Date().toISOString();

      const lote = lots.find((l) => l.id === lotId) ?? selectedLot;
      const pastoId = lote?.pasture_id ?? null;
      const payload: PayloadAbastecimento = {
        lot_id: lotId,
        amount_delivered_kg: totalKg,
        delivery_date: deliveryDate,
        cocho_quality: cochoQuality!,
        has_reservoir: hasReservoir,
        reservoir_bags_before: hasReservoir ? reservoirBagsBefore : null,
        reservoir_bags_added: hasReservoir ? reservoirBagsAdded : null,
        cocho_bags_added: cochoBagsAdded,
        notes: notes.trim() || null,
        latitude: lat,
        longitude: lng,
        // Quem registrou é quem entregou — mesmo que o envio aconteça depois, com outra sessão
        delivered_by: profile?.id ?? null,
        farm_id: profile?.farm_id ?? null,
        // Só no app: efeito otimista ("pasto abastecido") e descrição nas Pendências.
        pasture_id: pastoId,
        pasto_nome: (pastoId && pastures.find((p) => p.id === pastoId)?.name) || null,
        lote_nome: lote?.name ?? null,
      };

      const invalido = validarAbastecimento(payload);
      if (invalido) {
        toast.error(invalido);
        return;
      }

      // Sempre pela outbox, mesmo online: ela grava no aparelho e envia na hora.
      await enfileirar('abastecimento', payload, {
        usuarioId: profile?.id ?? undefined,
        farmId: profile?.farm_id ?? undefined,
      });

      resetForm();
      setSelectedLot(null);

      await loadCompletions(diaAlvo);
      toast.success(mensagemAoSalvar(navigator.onLine));
    } catch (err) {
      console.error('Erro ao salvar o abastecimento:', err);
      toast.error(mensagemDeErroAoSalvar(err));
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
      statusEntregas,
      pendentesEnvio,
      falhasEnvio,
      isOnline,
      isCacheData,
      cacheInfo,
      isRetroactive,
      retroactiveDate,
      isSaving,
      pesoSaco,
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
      getLotTarget,
    },
  };
}
