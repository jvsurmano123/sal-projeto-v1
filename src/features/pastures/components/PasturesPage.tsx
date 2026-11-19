import React, { useState, useMemo, useRef, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import type { Pasture, Profile } from '@/types';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Trash2,
  Monitor,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { usePastures } from '../hooks/usePastures';
import { PastureList } from './PastureList';
import { PastureFilters } from './PastureFilters';
import { PastureDetail } from './PastureDetail';
import { sanitizeCoordinates } from '@/utils/pastureGeo';
import { isLoteProvisorio, MENSAGEM_LOTE_PROVISORIO } from '@/entities/lots/provisorio';
import { loteAtivoDoPasto, mensagemErroLote, MENSAGEM_PASTO_OCUPADO } from '@/entities/lots/loteDoPasto';
import { idOuNulo, lerPeso, validarNovoLote } from '@/entities/lots/campos';
import { herdService } from '@/features/herd/services/herdService';
import { pastureService, ExclusaoPastoRecusadaError } from '../services/pastureService';
import { novoLoteVazio, type NovoLoteDoPasto } from '../utils/novoLoteDoPasto';
import { SeloIdadeDados } from '@/components/SeloIdadeDados';
import { SemDadosDoCampo } from '@/components/SemDadosDoCampo';
import { PastureMapLazy as PastureMap } from './PastureMapLazy';

interface PasturesPageProps {
  profile: Profile | null;
}

export const PasturesPage: React.FC<PasturesPageProps> = ({ profile }) => {
  const { state, actions } = usePastures({ profile });
  const {
    retiros,
    pastures,
    lots,
    lotsParaEscrita,
    supplements,
    reservoirs,
    loading,
    pasturesBaseForList,
    pasturesDisplayedInList,
    selectedRetiro,
    pastureListSearch,
    escopo,
    semDadosLocais,
  } = state;
  const {
    refreshRetiros,
    refreshPastures,
    refreshLots,
    refreshSupplements,
    refreshReservoirs,
    setSelectedRetiro,
    setPastureListSearch,
  } = actions;

  const showPastureMap = useMediaQuery('(min-width: 1025px)');

  // Estados locais para edição
  const [editingPasture, setEditingPasture] = useState<Pasture | null>(null);
  const [editingLotId, setEditingLotId] = useState<string>('');
  const [newReservoirName, setNewReservoirName] = useState('');
  const [newReservoirCapacity, setNewReservoirCapacity] = useState<string>('500');
  const [isCreatingLot, setIsCreatingLot] = useState(false);
  const [novoLote, setNovoLote] = useState<NovoLoteDoPasto>(novoLoteVazio);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Seleção em lote
  const [selectedPastureIds, setSelectedPastureIds] = useState<Set<string>>(
    () => new Set()
  );
  const [showBulkDeleteDialog, setShowBulkDeleteDialog] = useState(false);
  const selectAllVisibleRef = useRef<HTMLInputElement>(null);

  const isLoading = loading || isSubmitting;

  // Derived: GeoJSON combinado para o mapa
  const combinedGeoJSON = useMemo(
    () => ({
      type: 'FeatureCollection',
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
            type: 'Feature',
            id: p.id,
            geometry: { ...featGeom, coordinates: cleanCoords },
            properties: {
              ...(p.geometry.properties || {}),
              name: p.name,
            },
          };
        })
        .filter(Boolean),
    }),
    [pastures]
  );

  const emptyPendingGeoJSON = useMemo(
    () => ({ type: 'FeatureCollection' as const, features: [] as any[] }),
    []
  );

  // Derived: contagem de cochos por pasto
  const reservoirsByPasture = useMemo(() => {
    const map = new Map<string, number>();
    reservoirs.forEach((r) => {
      map.set(r.pasture_id, (map.get(r.pasture_id) || 0) + 1);
    });
    return (pastureId: string) => map.get(pastureId) || 0;
  }, [reservoirs]);

  // Seleção
  const visiblePastureIds = useMemo(
    () => pasturesDisplayedInList.map((p) => p.id),
    [pasturesDisplayedInList]
  );

  const allVisibleSelected =
    visiblePastureIds.length > 0 &&
    visiblePastureIds.every((id) => selectedPastureIds.has(id));
  const someVisibleSelected = visiblePastureIds.some((id) =>
    selectedPastureIds.has(id)
  );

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
        visiblePastureIds.length > 0 &&
        visiblePastureIds.every((id) => next.has(id));
      if (allSel) {
        visiblePastureIds.forEach((id) => next.delete(id));
      } else {
        visiblePastureIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const fetchData = async () => {
    await Promise.all([
      refreshRetiros(),
      refreshPastures(),
      refreshLots(),
      refreshSupplements(),
      refreshReservoirs(),
    ]);
  };

  /** Mostra a recusa de excluir_pastures (pastos com animais aparecem pelo nome). */
  const mostrarErroExclusao = (error: unknown) => {
    if (error instanceof ExclusaoPastoRecusadaError && error.code === 'PASTO_COM_ANIMAIS') {
      const nomes = error.pastosComAnimais;
      toast.error(error.message || 'Há pastos com animais na seleção.', {
        description: nomes.length > 0
          ? `Com animais: ${nomes.join(', ')}. Transfira ou arquive os lotes desses pastos antes de excluir.`
          : 'Transfira ou arquive os lotes com animais antes de excluir.',
        duration: 10000,
      });
      return;
    }
    const msg = error instanceof Error ? error.message : String(error);
    toast.error('Erro ao excluir pastos: ' + msg);
  };

  const handleBulkDeletePastures = async () => {
    const ids = [...selectedPastureIds];
    if (ids.length === 0) return;
    setIsSubmitting(true);
    try {
      const result = await pastureService.excluirPastures(ids);

      setSelectedPastureIds(new Set());
      if (editingPasture && ids.includes(editingPasture.id)) {
        setEditingPasture(null);
        setEditingLotId('');
      }
      await fetchData();
      toast.success(result.message || `${ids.length} pasto(s) excluído(s).`);
    } catch (error: unknown) {
      console.error(error);
      mostrarErroExclusao(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdatePasture = async (pasture: Pasture) => {
    const loteAtual = loteAtivoDoPasto(lots, pasture.id);
    const novoLoteId = idOuNulo(editingLotId);
    const trocandoLote = (loteAtual?.id ?? null) !== novoLoteId;

    // Lote provisório (nascimento ainda não enviado) tem id local: não pode ser trocado/escrito
    if (trocandoLote && (isLoteProvisorio(loteAtual) || (novoLoteId && !lotsParaEscrita.some((l) => l.id === novoLoteId)))) {
      toast.error(MENSAGEM_LOTE_PROVISORIO);
      return;
    }

    // Lote com animais não sai do pasto pela edição: isso é transferência/arquivamento
    if (trocandoLote && loteAtual && (loteAtual.animal_count ?? 0) > 0) {
      toast.error(`O lote “${loteAtual.name}” tem ${loteAtual.animal_count} animais neste pasto.`, {
        description: 'Para trocar o lote do pasto, transfira os animais ou arquive o lote atual antes.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('pastures')
        .update({
          name: pasture.name,
          retiro_id: pasture.retiro_id,
          capacity: Number(pasture.capacity) || 0,
          total_area_ha: pasture.total_area_ha || null,
          effective_area_pct: pasture.effective_area_pct || null,
          grass_type: pasture.grass_type || null,
          grass_growth_profile: pasture.grass_growth_profile || null,
          trough_area_m2: pasture.trough_area_m2 || null,
          water_source_type: pasture.water_source_type || null,
          infestation_level: pasture.infestation_level || null,
          weed_profile: pasture.weed_profile || null,
          fence_type: pasture.fence_type || null,
        })
        .eq('id', pasture.id);

      if (error) {
        toast.error('Erro ao atualizar: ' + error.message);
        return;
      }

      if (trocandoLote) {
        // Só lote sem animais sai do pasto (verificado acima); o usuário foi avisado na tela
        if (loteAtual) {
          const { error: errSaida } = await supabase
            .from('lots')
            .update({ pasture_id: null })
            .eq('id', loteAtual.id);
          if (errSaida) {
            toast.error('Pasto salvo, mas o lote não foi trocado.', { description: mensagemErroLote(errSaida) });
            await fetchData();
            return;
          }
        }
        if (novoLoteId) {
          const { error: errEntrada } = await supabase
            .from('lots')
            .update({ pasture_id: pasture.id })
            .eq('id', novoLoteId);
          if (errEntrada) {
            toast.error('Pasto salvo, mas o lote não foi associado.', { description: mensagemErroLote(errEntrada) });
            await fetchData();
            return;
          }
        }
      }

      await fetchData();
      setEditingPasture(null);
      setEditingLotId('');
      toast.success('Configurações do pasto salvas.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePasture = async () => {
    if (!editingPasture) return;
    setIsSubmitting(true);
    try {
      const result = await pastureService.excluirPastures([editingPasture.id]);
      await fetchData();
      setEditingPasture(null);
      setEditingLotId('');
      toast.success(result.message || 'Pasto excluído.');
    } catch (error: unknown) {
      mostrarErroExclusao(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateReservoir = async () => {
    if (!editingPasture || !newReservoirName) return;
    setIsSubmitting(true);
    const { error } = await supabase.from('reservoirs').insert({
      pasture_id: editingPasture.id,
      name: newReservoirName,
      capacity_kg: Number(newReservoirCapacity) || 10,
    });
    if (error) {
      toast.error('Erro ao criar cocho: ' + error.message);
    } else {
      await fetchData();
      setNewReservoirName('');
      setNewReservoirCapacity('500');
    }
    setIsSubmitting(false);
  };

  const handleCreateLotAssociated = async () => {
    if (!profile?.farm_id || !editingPasture) return;

    // Um lote ativo por pasto: só cria em pasto vazio
    const ocupante = loteAtivoDoPasto(lots, editingPasture.id);
    if (ocupante) {
      toast.error(MENSAGEM_PASTO_OCUPADO, { description: `Lote atual: ${ocupante.name}.` });
      return;
    }

    const peso = lerPeso(novoLote.averageWeight);
    const erro = validarNovoLote({
      name: novoLote.name,
      pasture_id: editingPasture.id,
      animal_category: novoLote.animalCategory,
      animal_sex: novoLote.animalSex,
      average_weight_kg: peso,
    });
    if (erro) {
      toast.error(erro);
      return;
    }
    const quantidade = parseInt(novoLote.animalCount, 10);
    if (!(quantidade > 0)) {
      toast.error('Informe a quantidade de animais.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await herdService.create(profile.farm_id, {
        name: novoLote.name,
        animal_count: quantidade,
        pasture_id: editingPasture.id,
        supplement_id: idOuNulo(novoLote.supplementId),
        animal_category: novoLote.animalCategory,
        animal_sex: novoLote.animalSex,
        average_weight_kg: peso,
      });
      await fetchData();
      setEditingLotId(result.id);
      setIsCreatingLot(false);
      setNovoLote(novoLoteVazio());
      toast.success(result.offline
        ? 'Lote salvo no aparelho e associado ao pasto. Será sincronizado quando houver conexão.'
        : 'Lote criado e associado.');
    } catch (error: unknown) {
      toast.error('Erro ao criar lote', { description: mensagemErroLote(error) });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteReservoir = async (id: string) => {
    setIsSubmitting(true);
    const { error } = await supabase.from('reservoirs').delete().eq('id', id);
    if (!error) {
      toast.info('Infraestrutura removida.');
      await fetchData();
    }
    setIsSubmitting(false);
  };

  const openEditor = (p: Pasture) => {
    setEditingPasture(p);
    setEditingLotId(loteAtivoDoPasto(lots, p.id)?.id ?? '');
    setIsCreatingLot(false);
    setNovoLote(novoLoteVazio());
  };

  const cabecalho = (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
        Mapa e pastagens
      </h1>
      <p className="text-sm text-muted-foreground mt-1">
        {showPastureMap
          ? 'Visualize polígonos, filtre por retiro e edite pastos na lista abaixo'
          : 'Filtre por retiro e edite pastos na lista — o mapa interativo fica disponível no computador'}
      </p>
      <SeloIdadeDados escopo={escopo} className="mt-2" />
    </div>
  );

  // Aparelho sem pacote de campo e sem internet
  if (semDadosLocais) {
    return (
      <div className="space-y-6 p-4 md:p-6">
        {cabecalho}
        <SemDadosDoCampo />
      </div>
    );
  }

  // Loading state
  if (loading && !editingPasture) {
    return (
      <div className="space-y-6 p-4 md:p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Header */}
      {cabecalho}

      <PastureFilters
        retiros={retiros}
        selectedRetiro={selectedRetiro}
        onRetiroChange={(v) => setSelectedRetiro(v === 'all' ? '' : v)}
        search={pastureListSearch}
        onSearchChange={setPastureListSearch}
      />

      {/* Mapa + Lista */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {showPastureMap ? (
          <PastureMap
            geojsonData={combinedGeoJSON}
            pendingGeoJSON={emptyPendingGeoJSON}
            selectedFeatureId={editingPasture?.id || undefined}
            onFeatureSelect={(f) => {
              const saved = pastures.find((p) => p.id === f.id);
              if (saved) openEditor(saved);
            }}
            title="Mapa de Pastos"
            showBadge
          />
        ) : (
          <Card className="p-8 flex flex-col items-center justify-center text-center">
            <Monitor size={40} strokeWidth={1.75} className="text-signal mb-4" aria-hidden />
            <h2 className="text-lg font-bold mb-2">Mapa no computador</h2>
            <p className="text-sm text-muted-foreground max-w-sm">
              A visualização em mapa com polígonos está disponível apenas em
              telas largas (navegador no PC). Use a lista de pastos para
              buscar, filtrar e editar.
            </p>
          </Card>
        )}

        {/* Lista de pastos */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div>
                <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Pastos Cadastrados
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {pastureListSearch.trim() ? (
                    <>
                      <strong className="text-foreground">
                        {pasturesDisplayedInList.length}
                      </strong>{' '}
                      {pasturesDisplayedInList.length === 1
                        ? 'resultado'
                        : 'resultados'}{' '}
                      · {pasturesBaseForList.length} no
                      {selectedRetiro ? ' retiro' : ' total'}
                    </>
                  ) : selectedRetiro ? (
                    `${pasturesBaseForList.length} pastos no retiro filtrado`
                  ) : (
                    `${pastures.length} pastos no total`
                  )}
                </p>
              </div>
              <span className="text-xs text-muted-foreground font-semibold shrink-0">
                Clique no card para editar
              </span>
            </div>

            {/* Bulk actions */}
            {pasturesDisplayedInList.length > 0 && (
              <div className="flex items-center gap-3 mt-3 flex-wrap">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    ref={selectAllVisibleRef}
                    type="checkbox"
                    className="sr-only"
                    checked={allVisibleSelected}
                    onChange={handleToggleSelectAllVisible}
                    aria-label={`Selecionar todos os ${pasturesDisplayedInList.length} pastos visíveis`}
                  />
                  <Checkbox
                    checked={allVisibleSelected}
                    onCheckedChange={handleToggleSelectAllVisible}
                  />
                  <span>
                    Selecionar todos ({pasturesDisplayedInList.length})
                  </span>
                </label>
                {selectedPastureIds.size > 0 && (
                  <>
                    <Badge variant="secondary">
                      {selectedPastureIds.size} selecionado(s)
                    </Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs"
                      onClick={() => setSelectedPastureIds(new Set())}
                    >
                      Limpar
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      className="text-xs gap-1.5"
                      onClick={() => setShowBulkDeleteDialog(true)}
                      disabled={isLoading}
                    >
                      <Trash2 size={14} /> Excluir selecionados
                    </Button>
                  </>
                )}
              </div>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[60vh] overflow-y-auto">
              <PastureList
                pastures={pasturesDisplayedInList}
                retiros={retiros}
                lots={lots}
                reservoirsByPasture={reservoirsByPasture}
                selectedIds={selectedPastureIds}
                onToggleSelect={togglePastureSelection}
                onSelectPasture={openEditor}
                totalPastures={pasturesBaseForList.length}
                selectedRetiro={selectedRetiro}
                searchQuery={pastureListSearch}
                onClearSearch={() => setPastureListSearch('')}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dialog de edição do pasto */}
      {editingPasture && (
        <PastureDetail
          pasture={editingPasture}
          lots={lots}
          retiros={retiros}
          supplements={supplements}
          reservoirs={reservoirs}
          editingLotId={editingLotId}
          isCreatingLot={isCreatingLot}
          novoLote={novoLote}
          newReservoirName={newReservoirName}
          newReservoirCapacity={newReservoirCapacity}
          loading={isLoading}
          onUpdatePasture={handleUpdatePasture}
          onDeletePasture={handleDeletePasture}
          onClose={() => {
            setEditingPasture(null);
            setEditingLotId('');
          }}
          onLotChange={setEditingLotId}
          onPastureChange={setEditingPasture}
          onCreateLot={handleCreateLotAssociated}
          onToggleCreateLot={() => setIsCreatingLot(!isCreatingLot)}
          onNovoLoteChange={(campos) => setNovoLote((prev) => ({ ...prev, ...campos }))}
          onCreateReservoir={handleCreateReservoir}
          onDeleteReservoir={handleDeleteReservoir}
          onNewReservoirNameChange={setNewReservoirName}
          onNewReservoirCapacityChange={setNewReservoirCapacity}
        />
      )}

      {/* AlertDialog para exclusão em massa */}
      <AlertDialog
        open={showBulkDeleteDialog}
        onOpenChange={setShowBulkDeleteDialog}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir pastos selecionados?</AlertDialogTitle>
            <AlertDialogDescription>
              Excluir {selectedPastureIds.size} pasto(s)? Pastos com lote ativo
              com animais impedem a exclusão (transfira ou arquive o lote
              antes). Lotes sem animais são arquivados e os cochos destes pastos
              são removidos. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowBulkDeleteDialog(false);
                handleBulkDeletePastures();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
