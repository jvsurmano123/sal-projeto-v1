import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import type { Pasture, Profile } from '@/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  MoveRight,
  Monitor,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { usePastures } from '../hooks/usePastures';
import { PastureMap } from './PastureMap';
import { PastureList } from './PastureList';
import { PastureFilters } from './PastureFilters';
import { PastureDetail } from './PastureDetail';
import { sanitizeCoordinates } from '@/utils/pastureGeo';

interface PasturesPageProps {
  profile: Profile | null;
}

export const PasturesPage: React.FC<PasturesPageProps> = ({ profile }) => {
  const { state, actions } = usePastures({ profile });
  const {
    retiros,
    pastures,
    lots,
    supplements,
    reservoirs,
    loading,
    pasturesBaseForList,
    pasturesDisplayedInList,
    selectedRetiro,
    pastureListSearch,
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

  const navigate = useNavigate();
  const showPastureMap = useMediaQuery('(min-width: 1025px)');

  // Estados locais para edição
  const [editingPasture, setEditingPasture] = useState<Pasture | null>(null);
  const [editingLotId, setEditingLotId] = useState<string>('');
  const [newReservoirName, setNewReservoirName] = useState('');
  const [newReservoirCapacity, setNewReservoirCapacity] = useState<string>('500');
  const [isCreatingLot, setIsCreatingLot] = useState(false);
  const [newLotName, setNewLotName] = useState('');
  const [newLotCount, setNewLotCount] = useState('');
  const [newLotSupplementId, setNewLotSupplementId] = useState('');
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

  const handleBulkDeletePastures = async () => {
    const ids = [...selectedPastureIds];
    if (ids.length === 0) return;
    setIsSubmitting(true);
    try {
      const { error: lotsErr } = await supabase
        .from('lots')
        .update({ pasture_id: null })
        .in('pasture_id', ids);
      if (lotsErr) throw lotsErr;

      const { error: resErr } = await supabase
        .from('reservoirs')
        .delete()
        .in('pasture_id', ids);
      if (resErr) throw resErr;

      const { error: pastoErr } = await supabase
        .from('pastures')
        .delete()
        .in('id', ids);
      if (pastoErr) throw pastoErr;

      setSelectedPastureIds(new Set());
      if (editingPasture && ids.includes(editingPasture.id)) {
        setEditingPasture(null);
        setEditingLotId('');
      }
      await fetchData();
      toast.success(`${ids.length} pasto(s) excluído(s).`);
    } catch (error: unknown) {
      console.error(error);
      const msg = error instanceof Error ? error.message : String(error);
      toast.error('Erro ao excluir pastos: ' + msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdatePasture = async (pasture: Pasture) => {
    setIsSubmitting(true);
    const { error } = await supabase
      .from('pastures')
      .update({
        name: pasture.name,
        retiro_id: pasture.retiro_id,
        capacity: Number(pasture.capacity) || 0,
      })
      .eq('id', pasture.id);

    if (error) {
      toast.error('Erro ao atualizar: ' + error.message);
    } else {
      const oldLot = lots.find((l) => l.pasture_id === pasture.id);
      if (oldLot && oldLot.id !== editingLotId) {
        await supabase
          .from('lots')
          .update({ pasture_id: null })
          .eq('id', oldLot.id);
      }
      if (editingLotId && (!oldLot || oldLot.id !== editingLotId)) {
        await supabase
          .from('lots')
          .update({ pasture_id: pasture.id })
          .eq('id', editingLotId);
      }

      await fetchData();
      setEditingPasture(null);
      setEditingLotId('');
      toast.success('Configurações do pasto salvas.');
    }
    setIsSubmitting(false);
  };

  const handleDeletePasture = async () => {
    if (!editingPasture) return;
    setIsSubmitting(true);
    const { error } = await supabase
      .from('pastures')
      .delete()
      .eq('id', editingPasture.id);

    if (error) {
      toast.error('Erro ao excluir: ' + error.message);
    } else {
      const oldLot = lots.find((l) => l.pasture_id === editingPasture.id);
      if (oldLot)
        await supabase
          .from('lots')
          .update({ pasture_id: null })
          .eq('id', oldLot.id);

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
    if (!profile?.farm_id || !editingPasture || !newLotName || !newLotCount)
      return;
    setIsSubmitting(true);

    const { data, error } = await supabase
      .from('lots')
      .insert({
        farm_id: profile.farm_id,
        name: newLotName,
        animal_count: Number(newLotCount),
        pasture_id: editingPasture.id,
        supplement_id: newLotSupplementId || null,
      })
      .select()
      .single();

    if (error) {
      toast.error('Erro ao criar lote: ' + error.message);
    } else if (data) {
      await fetchData();
      setEditingLotId(data.id);
      setIsCreatingLot(false);
      setNewLotName('');
      setNewLotCount('');
      setNewLotSupplementId('');
      toast.success('Lote criado e associado.');
    }
    setIsSubmitting(false);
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
    const sl = lots.find((l) => l.pasture_id === p.id);
    setEditingLotId(sl ? sl.id : '');
  };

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
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
          Mapa e pastagens
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {showPastureMap
            ? 'Visualize polígonos, filtre por retiro e edite pastos na lista abaixo'
            : 'Filtre por retiro e edite pastos na lista — o mapa interativo fica disponível no computador'}
        </p>
      </div>

      {/* Tabs para sub-navegação */}
      <Tabs defaultValue="mapa" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="mapa">Mapa</TabsTrigger>
          <TabsTrigger value="cadastro">Cadastro</TabsTrigger>
          <TabsTrigger value="retiros">Retiros</TabsTrigger>
          <TabsTrigger value="importacao">Importação</TabsTrigger>
        </TabsList>

        {/* ── TAB: MAPA ── */}
        <TabsContent value="mapa" className="space-y-4">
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
                <Monitor
                  size={40}
                  strokeWidth={1.75}
                  className="text-[#c9e265] mb-4"
                  aria-hidden
                />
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
        </TabsContent>

        {/* ── TAB: CADASTRO ── */}
        <TabsContent value="cadastro">
          <PastureCadastroTab profile={profile} />
        </TabsContent>

        {/* ── TAB: RETIROS ── */}
        <TabsContent value="retiros">
          <PastureRetirosTab profile={profile} />
        </TabsContent>

        {/* ── TAB: IMPORTAÇÃO ── */}
        <TabsContent value="importacao">
          <PastureImportacaoTab profile={profile} />
        </TabsContent>
      </Tabs>

      {/* FAB - Transferência rápida */}
      <Button
        onClick={() => navigate('/transferir')}
        aria-label="Transferir lotes entre pastos"
        className="fixed bottom-6 right-6 h-14 w-14 rounded-2xl bg-[#2E7D32] hover:bg-[#2E7D32]/90 text-white shadow-lg z-50"
        size="icon"
      >
        <MoveRight size={24} />
      </Button>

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
          newLotName={newLotName}
          newLotCount={newLotCount}
          newLotSupplementId={newLotSupplementId}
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
          onNewLotNameChange={setNewLotName}
          onNewLotCountChange={setNewLotCount}
          onNewLotSupplementIdChange={setNewLotSupplementId}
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
              Excluir {selectedPastureIds.size} pasto(s)? Lotes associados serão
              desvinculados. Cochos nestes pastos também serão removidos. Esta
              ação não pode ser desfeita.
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

/* ── Sub-components para as Tabs ── */
/* Estes serão substituídos pelas sub-páginas migradas na Task 3 */

import { PastureCadastroPage } from './PastureCadastroPage';
import { PastureRetirosPage } from './PastureRetirosPage';
import { PastureImportacaoPage } from './PastureImportacaoPage';

const PastureCadastroTab: React.FC<{ profile: Profile | null }> = ({
  profile,
}) => <PastureCadastroPage profile={profile} />;

const PastureRetirosTab: React.FC<{ profile: Profile | null }> = ({
  profile,
}) => <PastureRetirosPage profile={profile} />;

const PastureImportacaoTab: React.FC<{ profile: Profile | null }> = ({
  profile,
}) => <PastureImportacaoPage profile={profile} />;
