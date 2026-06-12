import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Plus, Activity, Package } from 'lucide-react';
import { StatCards } from './StatCards';
import { LotFilters } from './LotFilters';
import { LotCard } from './LotCard';
import { LotForm } from './LotForm';
import { BulkLotForm } from './BulkLotForm';
import { useHerd } from '../hooks/useHerd';
import { useLotFilters } from '../hooks/useLotFilters';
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

  // Loading state
  if (loading && lots.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#080706]">
        <div className="flex flex-col items-center gap-4">
          <Skeleton className="w-8 h-8 rounded-full bg-[#1c1a16]" />
          <span className="text-[#fafafa] font-bold">Carregando dados da pecuária...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="reveal">
      {/* Header */}
      <header className="page-header mb-8">
        <div className="header-main">
          <h1 className="page-title">Gestão de Lotes</h1>
          <p className="page-subtitle">Monitoramento de animais, lotação por pasto e nutrição operacional.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 w-full max-w-[400px]">
          <Button
            variant="outline"
            onClick={() => setIsBulkModalOpen(true)}
            className="w-full border-border text-foreground bg-transparent hover:bg-accent hover:text-accent-foreground rounded-full text-[0.8rem] font-semibold"
          >
            <Activity size={16} className="mr-2" />
            MASSA
          </Button>
          <Button
            onClick={handleNewLot}
            className="w-full bg-[#18181a] text-[#fafafa] hover:bg-[#18181a]/80 rounded-full text-[0.8rem] font-semibold"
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

      {/* Lot Cards Grid */}
      <div className="bg-card border border-border rounded-[24px] shadow-[inset_0_1px_rgba(255,255,255,0.05),0_24px_48px_-32px_rgba(0,0,0,0.05)]">
        <div className="p-6 pb-0 border-b border-border mb-0">
          <h3 className="text-[0.75rem] font-extrabold uppercase tracking-[1.5px] text-card-foreground">
            INVENTÁRIO DE LOTES
          </h3>
          <p className="text-[0.8rem] text-muted-foreground mt-1">
            Listagem detalhada por pasto e categoria
          </p>
        </div>

        <div className="p-6">
          {filteredLots.length === 0 ? (
            <div className="py-16 px-6 text-center text-[#9a9994]">
              <Package size={40} className="mx-auto mb-4 opacity-20" />
              <p className="text-sm">Nenhum lote registrado para os filtros selecionados.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredLots.map((lot) => (
                <LotCard
                  key={lot.id}
                  lot={lot}
                  onEdit={handleEdit}
                  onDelete={async (lotId) => {
                    const { herdService } = await import('../services/herdService');
                    try {
                      await herdService.delete(lotId);
                      const { toast } = await import('sonner');
                      toast.info('Lote removido do rebanho.');
                      await refreshLots();
                    } catch (error: any) {
                      const { toast } = await import('sonner');
                      toast.error('Erro ao excluir: ' + error.message);
                    }
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>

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
    </div>
  );
};
