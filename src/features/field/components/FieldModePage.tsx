import React, { useState } from 'react';
import { Navigation, Play, ChevronLeft } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { Profile } from '@/types';
import { useFieldMode, AVISO_SEM_PESO_SACO } from '../hooks/useFieldMode';
import { CacheStatus } from './CacheStatus';
import { FalhasDeEnvio } from './FalhasDeEnvio';
import { RetroactivePanel } from './RetroactivePanel';
import { RetiroSelector } from './RetiroSelector';
import { RouteProgress } from './RouteProgress';
import { LotSelector } from './LotSelector';
import { FulfillmentForm } from './FulfillmentForm';
import { SemDadosDoCampo } from '@/components/SemDadosDoCampo';
import { SeloIdadeDados } from '@/components/SeloIdadeDados';

interface FieldModePageProps {
  profile: Profile | null;
}

export const FieldModePage: React.FC<FieldModePageProps> = ({ profile }) => {
  const { state, actions, computed } = useFieldMode(profile);
  const [falhasAbertas, setFalhasAbertas] = useState(false);

  const {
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
    pesoSaco,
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
    escopo,
    semDadosLocais,
  } = state;

  const { routeLots, completedCount, lotTarget, getLotTarget } = computed;

  const descreverLote = (lotId: string) => {
    const lote = lots.find((l) => l.id === lotId);
    if (!lote) return undefined;
    const pasto = pastures.find((p) => p.id === lote.pasture_id);
    return pasto ? `${pasto.name} • ${lote.name}` : lote.name;
  };

  const statusDeEnvio = (
    <>
      <CacheStatus
        isOnline={isOnline}
        isCacheData={isCacheData}
        cacheInfo={cacheInfo}
        onForceSync={actions.handleForceSync}
        pendentes={pendentesEnvio}
        falhas={falhasEnvio}
        onAbrirFalhas={() => setFalhasAbertas(true)}
      />
      <FalhasDeEnvio
        open={falhasAbertas}
        onOpenChange={setFalhasAbertas}
        descreverLote={descreverLote}
      />
    </>
  );

  const aguardandoNaRota = routeLots.filter((l) => statusEntregas.get(l.id) === 'pendente').length;

  // ── View 1: Select Retiro ──
  if (!selectedRetiro || !isRouteActive) {
    return (
      <div className="min-h-screen bg-background p-4 md:p-6 pb-20 text-foreground">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-black uppercase tracking-widest truncate">
              LOGÍSTICA
            </h1>
            <span className="text-[0.7rem] font-bold opacity-60 truncate block">
              MÁXIMA AGRONEGÓCIOS • SISTEMA HUD
            </span>
            <SeloIdadeDados escopo={escopo} className="mt-2" />
          </div>
          {statusDeEnvio}
        </div>

        {/* Retroactive Mode (Admin only) */}
        {profile?.role === 'admin' && (
          <RetroactivePanel
            isRetroactive={isRetroactive}
            onToggle={actions.setIsRetroactive}
            retroactiveDate={retroactiveDate}
            onDateChange={actions.setRetroactiveDate}
          />
        )}

        {/* Retiro Selector */}
        {semDadosLocais ? (
          <SemDadosDoCampo />
        ) : (
          <RetiroSelector
            retiros={retiros}
            lots={lots}
            pastures={pastures}
            onSelect={actions.handleSelectRetiro}
          />
        )}

        {/* Confirm Dialog */}
        <Dialog open={showConfirmModal} onOpenChange={(open) => !open && actions.handleCancelRetiro()}>
          <DialogContent className="max-w-sm border-primary/40 bg-card text-center">
            <DialogHeader>
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-none border border-border bg-secondary">
                <Navigation size={32} className="text-primary" />
              </div>
              <DialogTitle className="text-xl font-black uppercase">
                Iniciar Rota?
              </DialogTitle>
              <DialogDescription className="mt-3 text-sm font-semibold text-muted-foreground">
                Você está prestes a iniciar os lançamentos no setor{' '}
                <strong className="text-foreground">
                  {selectedRetiro?.name}
                </strong>
                .
              </DialogDescription>
            </DialogHeader>
            <div className="mt-6 flex flex-col gap-3">
              <Button
                onClick={actions.handleStartRoute}
                className="h-14 w-full bg-primary text-primary-foreground font-black uppercase tracking-wider hover:bg-primary/90"
              >
                <Play size={20} fill="currentColor" />
                CONFIRMAR INÍCIO
              </Button>
              <Button
                variant="ghost"
                onClick={actions.handleCancelRetiro}
                className="min-h-11 font-bold text-muted-foreground"
              >
                CANCELAR
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ── View 2: Active Route (Lots List) ──
  if (!selectedLot) {
    return (
      <div className="min-h-screen bg-background p-4 md:p-6 pb-20 text-foreground">
        {/* Header */}
        <div className="mb-6 flex items-start gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={actions.handleBackToRoute}
            className="min-h-11 min-w-11 border-border"
          >
            <ChevronLeft size={20} />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-black uppercase tracking-widest truncate">
              {selectedRetiro.name}
            </h1>
            <p className="text-[0.65rem] font-black uppercase tracking-wider text-primary">
              Operação em Progresso • {completedCount}/{routeLots.length}{' '}
              Concluídos
            </p>
            <SeloIdadeDados escopo={escopo} className="mt-1" />
            {aguardandoNaRota > 0 && (
              <p className="text-[0.65rem] font-black uppercase tracking-wider text-accent">
                {aguardandoNaRota} salvo(s) no aparelho, aguardando envio
              </p>
            )}
          </div>
          {statusDeEnvio}
        </div>

        {/* Progress Bar */}
        <RouteProgress
          completedCount={completedCount}
          totalCount={routeLots.length}
        />

        {/* Lot Grid */}
        <LotSelector
          lots={routeLots}
          pastures={pastures}
          completedLotIds={completedLotIds}
          statusEntregas={statusEntregas}
          onSelect={actions.handleSelectLot}
          getLotTarget={getLotTarget}
        />
      </div>
    );
  }

  // ── View 3: Fulfillment Form ──
  const pasture = pastures.find((p) => p.id === selectedLot.pasture_id);
  const supplement = supplements.find(
    (s) => s.id === selectedLot.supplement_id
  );

  return (
    <div className="min-h-screen bg-background p-4 md:p-6 pb-20 text-foreground">
      <FulfillmentForm
        lot={selectedLot}
        pasture={pasture}
        supplement={supplement}
        lotTarget={lotTarget!}
        isSaving={isSaving}
        avisoBloqueio={pesoSaco ? null : AVISO_SEM_PESO_SACO}
        cochoQuality={cochoQuality}
        hasReservoir={hasReservoir}
        reservoirBagsBefore={reservoirBagsBefore}
        reservoirBagsAdded={reservoirBagsAdded}
        cochoBagsAdded={cochoBagsAdded}
        notes={notes}
        onCochoQualityChange={actions.setCochoQuality}
        onHasReservoirChange={actions.setHasReservoir}
        onReservoirBagsBeforeChange={actions.setReservoirBagsBefore}
        onReservoirBagsAddedChange={actions.setReservoirBagsAdded}
        onCochoBagsAddedChange={actions.setCochoBagsAdded}
        onNotesChange={actions.setNotes}
        onSave={actions.handleSaveFulfillment}
        onBack={actions.handleBackToLots}
      />
    </div>
  );
};
