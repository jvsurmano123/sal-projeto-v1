import { useState, useEffect, useCallback, useMemo } from 'react';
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
import { lerTabela, type Escopo } from '@/lib/bancoLocal';
import { useTabelaLocal } from '@/hooks/useBancoLocal';
import { montarDadosDoCampo } from '../services/dadosCampo';
import type { DadosCampo, PerfilCampo } from '../services/dadosCampo';
import {
  calcularMetaDoLote,
  dataLocalISO,
  entregaNoDia,
  intervaloDoDia,
  montarStatusEntregas,
  obterLocalizacao,
  pesoDoSaco,
} from '../lib/rotaCampo';
import type { StatusEntrega } from '../lib/rotaCampo';
import { useDadosDoAparelho } from './useDadosDoAparelho';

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
    /** Os dados da rota vêm do banco local (sempre que o aparelho já recebeu o pacote). */
    isCacheData: boolean;
    /** Texto antigo de "dados salvos em"; a idade agora aparece no `SeloIdadeDados`. */
    cacheInfo: string | null;
    /** Escopo local (`fazenda:usuário`) para o `SeloIdadeDados`. */
    escopo: Escopo | null;
    /** Aparelho sem pacote de campo e sem internet: não há rota para mostrar. */
    semDadosLocais: boolean;
    /** Primeira leitura do banco local ainda em andamento. */
    carregandoDados: boolean;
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
    /** Baixa o pacote de campo de novo (`atualizar({ forcar: true })`). */
    refresh: () => Promise<void>;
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

/**
 * Lotes com entrega no dia que já vieram no pacote (confirmadas no servidor).
 * Linhas com `_pendentes` são efeito otimista da outbox, ainda não enviadas:
 * essas a fila local já conta como "pendente".
 */
async function entregasDoDiaNoAparelho(escopo: Escopo, dia: string): Promise<string[]> {
  const linhas = await lerTabela('distribuicoes', escopo);
  return linhas
    .filter((d) => {
      const pendentes = (d as { _pendentes?: unknown })._pendentes;
      if (Array.isArray(pendentes) && pendentes.length > 0) return false;
      return entregaNoDia(d.delivery_date, dia);
    })
    .map((d) => d.lot_id)
    .filter((id): id is string => !!id);
}

const SEM_DADOS: DadosCampo = { farm: null, retiros: [], pastures: [], supplements: [], lots: [] };

export function useFieldMode(profile: Profile | null): UseFieldModeReturn {
  // ── Banco local (pacote de campo) ──
  const { escopo, meta, online: isOnline, semDadosLocais, refresh } = useDadosDoAparelho(profile);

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

  // ── Perfil (só os campos que importam, para os efeitos não rodarem à toa) ──
  const userId = profile?.id ?? null;
  const role = profile?.role ?? null;
  const farmId = profile?.farm_id ?? null;
  // `retiro_ids: []` de um capataz significa "sem acesso a nenhum retiro" (as
  // leituras locais falham fechado), NUNCA "acesso total".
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

  // ── Rota: lida do banco local, re-renderiza sozinha quando chega pacote novo ──
  const farmsLocal = useTabelaLocal('farms', escopo);
  const retirosLocal = useTabelaLocal('retiros', escopo);
  const pasturesLocal = useTabelaLocal('pastures', escopo);
  const supplementsLocal = useTabelaLocal('supplements', escopo);
  const lotsLocal = useTabelaLocal('lots', escopo);
  const carregandoDados =
    farmsLocal.carregando ||
    retirosLocal.carregando ||
    pasturesLocal.carregando ||
    supplementsLocal.carregando ||
    lotsLocal.carregando;

  const dados = useMemo<DadosCampo>(
    () =>
      farmId
        ? montarDadosDoCampo(
            {
              farms: farmsLocal.linhas,
              retiros: retirosLocal.linhas,
              pastures: pasturesLocal.linhas,
              supplements: supplementsLocal.linhas,
              lots: lotsLocal.linhas,
            },
            farmId,
            perfilCampo,
          )
        : SEM_DADOS,
    [
      farmId,
      perfilCampo,
      farmsLocal.linhas,
      retirosLocal.linhas,
      pasturesLocal.linhas,
      supplementsLocal.linhas,
      lotsLocal.linhas,
    ],
  );
  const { farm, retiros, pastures, supplements, lots } = dados;
  const isCacheData = !!meta;
  const cacheInfo: string | null = null;

  // ── Context Key: escopo local (fazenda + usuário) ──
  const contextKey = escopo ?? 'guest';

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

  // ── Load Completions ──
  const loadCompletions = useCallback(
    async (targetDate?: string) => {
      if (!userId) return;
      const dia = targetDate || dataLocalISO();
      // Conexão no momento do pedido (a leitura da outbox abaixo é assíncrona).
      const online = navigator.onLine;
      try {
        // Abastecimentos ainda no aparelho: tentando subir ou recusados.
        const itens = (await listarPendencias()).filter((i) => i.tipo === 'abastecimento');
        const pendentes = itens
          .filter((i) => i.estado !== 'falhou')
          .map((i) => i.payload as PayloadAbastecimento);
        const falhas = itens
          .filter((i) => i.estado === 'falhou')
          .map((i) => i.payload as PayloadAbastecimento);

        let enviados: string[] | null = null;

        if (online && farmId) {
          // Entregas de QUALQUER usuário (dois tratadores no mesmo retiro
          // precisam ver a entrega um do outro), só desta fazenda.
          try {
            const { inicio, fim } = intervaloDoDia(dia);
            const { data, error } = await supabase
              .from('distributions')
              .select('lot_id, lots!inner(farm_id)')
              .eq('lots.farm_id', farmId)
              .gte('delivery_date', inicio)
              .lte('delivery_date', fim);
            if (error) throw error;
            enviados = (data ?? [])
              .map((d: { lot_id: string | null }) => d.lot_id)
              .filter((id): id is string => !!id);
          } catch (err) {
            console.warn('[Campo] Erro ao consultar entregas do dia:', err);
            toast.warning('Não foi possível conferir no servidor as entregas do dia. Usando as salvas no aparelho.', {
              id: 'campo-entregas-erro',
            });
          }
        }

        // Offline (ou servidor com erro): entregas do dia que vieram no pacote.
        if (enviados === null) {
          enviados = escopo ? await entregasDoDiaNoAparelho(escopo, dia) : [];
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
    [userId, farmId, escopo],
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

  // ── Efeito 1: entregas do dia. Roda de novo ao voltar a internet (consulta
  //    o servidor) e ao chegar pacote novo (entregas locais). O envio da fila
  //    no `online` é feito pelo App. ──
  const versaoDoPacote = meta?.ultimoPacoteEm ?? 0;
  useEffect(() => {
    loadCompletions(diaAlvo);
  }, [loadCompletions, diaAlvo, isOnline, versaoDoPacote]);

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
      escopo,
      semDadosLocais,
      carregandoDados,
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
      refresh,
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
