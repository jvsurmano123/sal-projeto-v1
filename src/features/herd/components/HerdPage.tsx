import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, Activity, Package, Edit2, Trash2, Skull } from 'lucide-react';
import { StatCards } from './StatCards';
import { LotFilters } from './LotFilters';
import { LotForm } from './LotForm';
import { BulkLotForm } from './BulkLotForm';
import { useHerd } from '../hooks/useHerd';
import { useLotFilters } from '../hooks/useLotFilters';
import { DeathFormModal } from '../../mortality/components/DeathFormModal';
import { DeathHistoryTab } from '../../mortality/components/DeathHistoryTab';
import { useMortality } from '../../mortality/hooks/useMortality';
import type { Lot, Profile } from '@/types';

interface HerdPageProps {
  profile: Profile | null;
}

export const HerdPage: React.FC<HerdPageProps> = ({ profile }) => {
  const { lots, pastures, supplements, retiros, loading, refreshLots } = useHerd(profile);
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

  const { deaths, loading: deathsLoading, error: deathsError, isSubmitting: isDeathSubmitting, registerDeath, revertDeath } = useMortality({ profile });

  // Apply filters to lots
  const filteredLots = useMemo(
    () => applyFilters(lots, pastures),
    [lots, pastures, applyFilters]
  );

  // Calculate statistics from filtered lots
  const totalAnimals = filteredLots.reduce((acc, curr) => acc + curr.animal_count, 0);

  const avgConsumptionPerAnimal = totalAnimals > 0
    ? filteredLots.reduce((acc, curr) => {
        const s = supplements.find((sup) => sup.id === curr.supplement_id);
        return acc + (curr.animal_count * (s?.consumption_g_day || 0));
      }, 0) / totalAnimals / 1000
    : 0;

  const totalDailyConsumption = filteredLots.reduce((acc, curr) => {
    const s = supplements.find((sup) => sup.id === curr.supplement_id);
    return acc + (curr.animal_count * (s?.consumption_g_day || 0) / 1000);
  }, 0);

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

  const handleDeathRegistered = async (input: any) => {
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

  return (
    <div className="reveal">
      {/* Header */}
      <header className="page-header">
        <div className="header-main">
          <h1 className="page-title">Gestão de Lotes</h1>
          <p className="page-subtitle">Monitoramento de animais, lotação por pasto e nutrição operacional.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 w-full sm:max-w-[400px] max-w-full">
          <Button
            variant="outline"
            onClick={() => setIsBulkModalOpen(true)}
            className="min-h-11 w-full border-border text-foreground bg-transparent hover:bg-accent hover:text-accent-foreground rounded-none text-[0.8rem] font-semibold"
          >
            <Activity size={16} className="mr-2" />
            MASSA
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
                  {filteredLots.map((lot: any) => {
                    const pasture = lot.pastures;
                    const supplement = lot.supplements;
                    return (
                      <TableRow key={lot.id} className="hover:bg-muted/50">
                        <TableCell className="font-semibold text-sm py-3 pl-5">{lot.name}</TableCell>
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
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleRegisterDeath(lot.id)} title="Registrar morte"><Skull size={14} /></Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(lot)}><Edit2 size={14} /></Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive"
                              onClick={async () => {
                                const { herdService } = await import('../services/herdService');
                                try { await herdService.delete(lot.id); const { toast } = await import('sonner'); toast.info('Lote removido.'); await refreshLots(); }
                                catch (error: any) { const { toast } = await import('sonner'); toast.error(error.message); }
                              }}><Trash2 size={14} /></Button>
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
        farmId={profile?.farm_id || ''}
        onSave={refreshLots}
      />

      {/* Bulk Lot Form Modal */}
      <BulkLotForm
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
        pastures={pastures}
        supplements={supplements}
        farmId={profile?.farm_id || ''}
        onSave={refreshLots}
      />

      {/* Death Form Modal */}
      <DeathFormModal
        isOpen={isDeathModalOpen}
        onClose={() => { setIsDeathModalOpen(false); setSelectedDeathLotId(''); }}
        lots={lots}
        preselectedLotId={selectedDeathLotId}
        onRegister={handleDeathRegistered}
        isSubmitting={isDeathSubmitting}
      />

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
    </div>
  );
};
