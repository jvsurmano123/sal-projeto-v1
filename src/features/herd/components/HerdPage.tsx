import React, { useState, useMemo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, Activity, Package, Edit2, Trash2, Skull } from 'lucide-react';
import { CowIcon } from '@/components/icons/CowIcon';
import { StatCards } from './StatCards';
import { LotFilters } from './LotFilters';
import { LotForm } from './LotForm';
import { BulkLotForm } from './BulkLotForm';
import { useHerd } from '../hooks/useHerd';
import { useLotFilters } from '../hooks/useLotFilters';
import { DeathFormModal } from '../../mortality/components/DeathFormModal';
import { DeathHistoryTab } from '../../mortality/components/DeathHistoryTab';
import { useMortality } from '../../mortality/hooks/useMortality';
import { BirthFormModal } from './BirthFormModal';
import { BirthHistoryTab } from './BirthHistoryTab';
import { LotDetailsModal } from './LotDetailsModal';
import { DeleteLotDialog } from './DeleteLotDialog';
import { ArchivedLotsTab } from './ArchivedLotsTab';
import { useBirths } from '../hooks/useBirths';
import { useLotesComReversaoPendente } from '../hooks/useLotesComReversaoPendente';
import { herdService, LoteRecusadoError } from '../services/herdService';
import { SemDadosDoCampo } from '@/components/SemDadosDoCampo';
import { SeloIdadeDados } from '@/components/SeloIdadeDados';
import { toast } from 'sonner';
import { loteAtivoDoPasto } from '@/entities/lots/loteDoPasto';
import { isLoteProvisorio, MENSAGEM_LOTE_PROVISORIO } from '@/entities/lots/provisorio';
import type { BirthInput, DeathInput, Lot, Profile, Pasture, Retiro } from '@/types';
import { MarcaDoLoteBadge } from './MarcaDoLote';
import { AvisoLancamentosParados } from './AvisoLancamentosParados';

type LotWithJoins = Lot & {
  pastures?: { name?: string; retiro_id?: string } | null;
  supplements?: { name?: string; consumption_g_day?: number } | null;
};

type PastureWithRetiro = Pasture & { retiros?: Retiro | null };

interface HerdPageProps {
  profile: Profile | null;
}

export const HerdPage: React.FC<HerdPageProps> = ({ profile }) => {
  const lotesComReversaoPendente = useLotesComReversaoPendente();
  const { lots, archivedLots, pastures, supplements, retiros, breeds, loading, semDadosLocais, escopo, refreshLots, marcasDeLote, lancamentosParados } = useHerd(profile);
  const {
    selectedRetiroId,
    setSelectedRetiroId,
    filterStartDate,
    setFilterStartDate,
    filterEndDate,
    setFilterEndDate,
    showFilters,
    toggleFilters,
    applyFilters,
  } = useLotFilters();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [editingLot, setEditingLot] = useState<Partial<Lot> | null>(null);
  const [isDeathModalOpen, setIsDeathModalOpen] = useState(false);
  const [selectedDeathLotId, setSelectedDeathLotId] = useState<string>('');
  const [selectedLot, setSelectedLot] = useState<LotWithJoins | null>(null);

  const { deaths, loading: deathsLoading, error: deathsError, isSubmitting: isDeathSubmitting, registerDeath, revertDeath } = useMortality({ profile });

  const [activeTab, setActiveTab] = useState<'lots' | 'births' | 'archived'>('lots');
  const [isBirthModalOpen, setIsBirthModalOpen] = useState(false);
  const [lotToDelete, setLotToDelete] = useState<LotWithJoins | null>(null);
  const [isDeletingLot, setIsDeletingLot] = useState(false);
  const [restoringLotId, setRestoringLotId] = useState<string | null>(null);

  const { births, birthMonths, totalBirths, loading: birthsLoading, registerBirth, revertBirth, isOffline } = useBirths(profile);

  // Índices por id: evitam `find` dentro da ordenação e das estatísticas
  const pastureById = useMemo(
    () => new Map(pastures.map((p) => [p.id, p as PastureWithRetiro])),
    [pastures],
  );
  const retiroNameById = useMemo(() => new Map(retiros.map((r) => [r.id, r.name])), [retiros]);
  const consumoPorSuplemento = useMemo(
    () => new Map(supplements.map((s) => [s.id, s.consumption_g_day || 0])),
    [supplements],
  );

  // Nome do retiro a partir do join do pasto (ou da lista de retiros)
  const getRetiroName = useCallback((pastureId: string | null): string => {
    if (!pastureId) return '';
    const pasture = pastureById.get(pastureId);
    if (pasture?.retiros?.name) return pasture.retiros.name;
    return (pasture?.retiro_id && retiroNameById.get(pasture.retiro_id)) || '';
  }, [pastureById, retiroNameById]);

  // Apply filters to lots, ordenando por retiro → pasto → nome do lote (alfabético)
  const filteredLots = useMemo(
    () => {
      const filtered = applyFilters(lots, pastures);
      // Chave calculada uma vez por lote, não a cada comparação
      const chaves = new Map(
        filtered.map((l) => [
          l.id,
          { retiro: getRetiroName(l.pasture_id), pasto: (l as LotWithJoins).pastures?.name || '' },
        ]),
      );
      return [...filtered].sort((a, b) => {
        const ka = chaves.get(a.id)!;
        const kb = chaves.get(b.id)!;
        const cmpRetiro = ka.retiro.localeCompare(kb.retiro, 'pt-BR');
        if (cmpRetiro !== 0) return cmpRetiro;

        const cmpPasture = ka.pasto.localeCompare(kb.pasto, 'pt-BR');
        if (cmpPasture !== 0) return cmpPasture;

        return (a.name || '').localeCompare(b.name || '', 'pt-BR');
      });
    },
    [lots, pastures, applyFilters, getRetiroName]
  );

  // Estatísticas dos lotes filtrados
  const { totalAnimals, avgConsumptionPerAnimal, totalDailyConsumption } = useMemo(() => {
    let animais = 0;
    let gramasDia = 0;
    for (const lote of filteredLots) {
      const qtd = lote.animal_count || 0;
      animais += qtd;
      gramasDia += qtd * (lote.supplement_id ? consumoPorSuplemento.get(lote.supplement_id) ?? 0 : 0);
    }
    return {
      totalAnimals: animais,
      avgConsumptionPerAnimal: animais > 0 ? gramasDia / animais / 1000 : 0,
      totalDailyConsumption: gramasDia / 1000,
    };
  }, [filteredLots, consumoPorSuplemento]);

  const handleEdit = (lot: Lot) => {
    setEditingLot(lot);
    setIsModalOpen(true);
  };

  const handleNewLot = () => {
    setEditingLot(null);
    setIsModalOpen(true);
  };

  const handleRetiroChange = (value: string) => {
    setSelectedRetiroId(value === 'all' ? '' : value);
  };

  const handleRegisterDeath = (lotId: string) => {
    setSelectedDeathLotId(lotId);
    setIsDeathModalOpen(true);
  };

  const handleDeathRegistered = async (input: DeathInput) => {
    const success = await registerDeath(input);
    if (success) {
      refreshLots();
    }
    return success;
  };

  const handleRevertDeath = async (deathId: string) => {
    const success = await revertDeath(deathId);
    if (success) {
      refreshLots();
    }
    return success;
  };

  // Excluir: o banco apaga lote sem animais e sem histórico e arquiva o resto;
  // lote com animais só é arquivado (zerado) com a confirmação do diálogo
  const handleConfirmDeleteLot = async (motivo: string, zerarAnimais: boolean) => {
    if (!lotToDelete) return;
    setIsDeletingLot(true);
    try {
      const result = await herdService.delete(profile?.farm_id || '', lotToDelete.id, motivo, zerarAnimais, {
        nome: lotToDelete.name,
      });
      if (result.offline) toast.info(result.message);
      else toast.success(result.message);
      await refreshLots();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível excluir o lote.');
    } finally {
      setIsDeletingLot(false);
      setLotToDelete(null);
    }
  };

  // O efeito local do nascimento precisa saber em qual lote os bezerros caem
  // (o servidor decide de novo ao receber: soma no lote ativo do pasto).
  const handleRegisterBirth = async (input: BirthInput) => {
    const lote = loteAtivoDoPasto(lots, input.pasture_id);
    await registerBirth(input, {
      lotePrevistoId: lote ? lote.id : loading ? undefined : null,
      pastoNome: pastures.find((p) => p.id === input.pasture_id)?.name,
    });
  };

  const handleRestoreLot = async (lot: Lot) => {
    setRestoringLotId(lot.id);
    try {
      const result = await herdService.desarquivar(lot.id);
      toast.success(result.message);
      await refreshLots();
    } catch (error: unknown) {
      if (error instanceof LoteRecusadoError && error.code === 'PASTO_OCUPADO') {
        // O pasto do lote já tem outro lote ativo (um lote ativo por pasto)
        toast.error(error.message || 'O pasto deste lote já tem outro lote ativo.', {
          description: 'Transfira ou arquive o lote que está no pasto agora e tente desarquivar de novo.',
        });
      } else {
        toast.error(error instanceof Error ? error.message : 'Não foi possível desarquivar o lote.');
      }
    } finally {
      setRestoringLotId(null);
    }
  };

  // Loading state
  if (loading && lots.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <Skeleton className="w-8 h-8 rounded-none" />
          <span className="text-foreground font-bold">Carregando dados da pecuária...</span>
        </div>
      </div>
    );
  }

  // Aparelho sem pacote de campo e sem conseguir baixar: avisa em vez de lista vazia
  if (semDadosLocais) {
    return (
      <div className="reveal">
        <header className="page-header">
          <div className="header-main">
            <h1 className="page-title">Gestão de Lotes</h1>
            <SeloIdadeDados escopo={escopo} className="mt-2" />
          </div>
        </header>
        <SemDadosDoCampo onTentarDeNovo={() => { void refreshLots(); }} />
      </div>
    );
  }

  return (
    <div className="reveal">
      {/* Header */}
      <header className="page-header">
        <div className="header-main">
          <h1 className="page-title">Gestão de Lotes</h1>
          <p className="page-subtitle">Monitoramento de animais, lotação por pasto e nutrição operacional.</p>
          <SeloIdadeDados escopo={escopo} className="mt-2" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full sm:max-w-[600px] max-w-full">
          <Button
            variant="outline"
            onClick={() => setIsBulkModalOpen(true)}
            className="min-h-11 w-full border-border text-foreground bg-transparent hover:bg-accent hover:text-accent-foreground rounded-none text-[0.8rem] font-semibold"
          >
            <Activity size={16} className="mr-2" />
            MASSA
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsBirthModalOpen(true)}
            className="min-h-11 w-full border-border text-foreground bg-transparent hover:bg-accent hover:text-accent-foreground rounded-none text-[0.8rem] font-semibold"
          >
            <CowIcon size={16} className="mr-2" />
            NASCIMENTOS
          </Button>
          <Button
            onClick={handleNewLot}
            className="min-h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90 rounded-none text-[0.8rem] font-semibold"
          >
            <Plus size={16} className="mr-2" />
            NOVO LOTE
          </Button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border mb-6">
        <button
          onClick={() => setActiveTab('lots')}
          className={`px-4 py-2 text-xs font-extrabold uppercase tracking-[1px] transition-colors ${
            activeTab === 'lots'
              ? 'text-foreground border-b-2 border-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Lotes
        </button>
        <button
          onClick={() => setActiveTab('births')}
          className={`px-4 py-2 text-xs font-extrabold uppercase tracking-[1px] transition-colors ${
            activeTab === 'births'
              ? 'text-foreground border-b-2 border-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Nascimentos
        </button>
        <button
          onClick={() => setActiveTab('archived')}
          className={`px-4 py-2 text-xs font-extrabold uppercase tracking-[1px] transition-colors ${
            activeTab === 'archived'
              ? 'text-foreground border-b-2 border-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Arquivados{archivedLots.length > 0 ? ` (${archivedLots.length})` : ''}
        </button>
      </div>

      {/* Lots Tab Content */}
      {activeTab === 'lots' && (
        <>
          {/* Stat Cards */}
          <StatCards
            totalAnimals={totalAnimals}
            avgConsumptionPerAnimal={avgConsumptionPerAnimal}
            totalDailyConsumption={totalDailyConsumption}
            lotsCount={filteredLots.length}
          />

          {/* Filters */}
          <LotFilters
            retiros={retiros}
            selectedRetiroId={selectedRetiroId}
            onRetiroChange={handleRetiroChange}
            startDate={filterStartDate}
            endDate={filterEndDate}
            onStartDateChange={setFilterStartDate}
            onEndDateChange={setFilterEndDate}
            showFilters={showFilters}
            onToggleFilters={toggleFilters}
            isAdmin={profile?.role === 'admin'}
          />

          {/* Lot Table */}
          <AvisoLancamentosParados quantidade={lancamentosParados} />
          <Card>
            <CardContent className="p-0">
              <div className="px-5 py-4 border-b border-border">
                <h3 className="text-xs font-extrabold uppercase tracking-[1.5px] text-card-foreground">
                  Inventário de Lotes
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Listagem detalhada por pasto e categoria
                </p>
              </div>

              {filteredLots.length === 0 ? (
                <div className="py-16 text-center text-muted-foreground">
                  <Package size={40} className="mx-auto mb-4 opacity-20" />
                  <p className="text-sm">Nenhum lote registrado para os filtros selecionados.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="font-bold pl-5">Lote</TableHead>
                        <TableHead className="font-bold">Pasto</TableHead>
                        <TableHead className="font-bold text-right w-20">Cabeças</TableHead>
                        <TableHead className="font-bold text-right w-16">Peso (kg)</TableHead>
                        <TableHead className="font-bold">Suplemento</TableHead>
                        <TableHead className="font-bold text-right w-28">Meta g/dia</TableHead>
                        <TableHead className="w-16 pr-3"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredLots.map((l) => { const lot = l as LotWithJoins;
                        const pasture = lot.pastures;
                        const supplement = lot.supplements;
                        // Lote provisório (nascimento offline): id local, sem escrita até sincronizar
                        const provisorio = isLoteProvisorio(lot);
                        return (
                          <TableRow
                            key={lot.id}
                            className="hover:bg-muted/50 cursor-pointer"
                            onClick={() => setSelectedLot(lot as LotWithJoins)}
                          >
                            <TableCell className="font-semibold text-sm py-3 pl-5">
                              {lot.name}
                              {/* Um único selo por lote: problema > reversão pendente > não enviado */}
                              <MarcaDoLoteBadge marca={marcasDeLote.get(lot.id)} reversaoPendente={lotesComReversaoPendente.has(lot.id)} />
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground py-3">{pasture?.name || '—'}</TableCell>
                            <TableCell className="text-right py-3">
                              <Badge variant="secondary" className="font-bold">{lot.animal_count || 0}</Badge>
                            </TableCell>
                            <TableCell className="text-right text-sm text-muted-foreground py-3">{lot.average_weight_kg || '—'}</TableCell>
                            <TableCell className="text-sm py-3">{supplement?.name || '—'}</TableCell>
                            <TableCell className="text-right text-sm text-muted-foreground py-3">
                              {supplement ? `${supplement.consumption_g_day}g` : '—'}
                            </TableCell>
                            <TableCell className="py-3 pr-3">
                              <div className="flex gap-0.5 justify-end">
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" disabled={provisorio} onClick={(e) => { e.stopPropagation(); handleRegisterDeath(lot.id); }} title={provisorio ? MENSAGEM_LOTE_PROVISORIO : 'Registrar morte'}><Skull size={14} /></Button>
                                <Button variant="ghost" size="icon" className="h-8 w-8" disabled={provisorio} title={provisorio ? MENSAGEM_LOTE_PROVISORIO : 'Editar lote'} onClick={(e) => { e.stopPropagation(); handleEdit(lot); }}><Edit2 size={14} /></Button>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" disabled={provisorio} title={provisorio ? MENSAGEM_LOTE_PROVISORIO : 'Excluir lote'}
                                  onClick={(e) => { e.stopPropagation(); setLotToDelete(lot as LotWithJoins); }}><Trash2 size={14} /></Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Death History */}
          <div className="mt-8">
            <DeathHistoryTab
              deaths={deaths}
              loading={deathsLoading}
              error={deathsError}
              profile={profile}
              onRevert={handleRevertDeath}
              isSubmitting={isDeathSubmitting}
            />
          </div>
        </>
      )}

      {/* Births Tab Content */}
      {activeTab === 'births' && (
        <BirthHistoryTab
          births={births}
          birthMonths={birthMonths}
          totalBirths={totalBirths}
          loading={birthsLoading}
          onRevert={(id) => { revertBirth(id).catch(() => { /* erro já mostrado no toast */ }); }}
          isOffline={isOffline}
          pastures={pastures}
        />
      )}

      {/* Archived Lots Tab Content */}
      {activeTab === 'archived' && (
        <ArchivedLotsTab
          lots={archivedLots}
          isAdmin={profile?.role === 'admin'}
          restoringId={restoringLotId}
          onRestore={handleRestoreLot}
        />
      )}

      {/* Delete Lot Confirmation */}
      <DeleteLotDialog
        lot={lotToDelete}
        isSubmitting={isDeletingLot}
        podeZerarAnimais={profile?.role === 'admin' || profile?.role === 'foreman'}
        onCancel={() => setLotToDelete(null)}
        onConfirm={handleConfirmDeleteLot}
      />

      {/* Lot Form Modal */}
      <LotForm
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingLot(null);
        }}
        editingLot={editingLot}
        pastures={pastures}
        supplements={supplements}
        breeds={breeds}
        lots={lots}
        farmId={profile?.farm_id || ''}
        onSave={refreshLots}
      />

      {/* Bulk Lot Form Modal */}
      <BulkLotForm
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
        pastures={pastures}
        supplements={supplements}
        lots={lots}
        farmId={profile?.farm_id || ''}
        onSave={refreshLots}
      />

      {/* Death Form Modal */}
      <DeathFormModal
        isOpen={isDeathModalOpen}
        onClose={() => { setIsDeathModalOpen(false); setSelectedDeathLotId(''); }}
        lots={lots}
        breeds={breeds}
        preselectedLotId={selectedDeathLotId}
        onRegister={handleDeathRegistered}
        isSubmitting={isDeathSubmitting}
      />

      {/* Birth Form Modal */}
      <BirthFormModal
        isOpen={isBirthModalOpen}
        onClose={() => setIsBirthModalOpen(false)}
        onSubmit={handleRegisterBirth}
        pastures={pastures}
        breeds={breeds || []}
        isSubmitting={birthsLoading}
      />

      {/* Lot Details Modal */}
      <LotDetailsModal
        isOpen={!!selectedLot}
        onClose={() => setSelectedLot(null)}
        lot={selectedLot}
        deaths={deaths}
        escopo={escopo}
      />
    </div>
  );
};
