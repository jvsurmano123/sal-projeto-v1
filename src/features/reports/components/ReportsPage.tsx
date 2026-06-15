import React from 'react';
import { Button } from '../../../components/ui/button';
import { Checkbox } from '../../../components/ui/checkbox';
import { Activity, CloudOff, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../../lib/supabase';
import type { Profile } from '../../../types';

import { useReports } from '../hooks/useReports';
import { useDistributionExport } from '../hooks/useDistributionExport';
import { StatCards } from './StatCards';
import { DistributionFilters } from './DistributionFilters';
import { PastureStatus } from './PastureStatus';
import { ExportPanel } from './ExportPanel';
import { DistributionCard } from './DistributionCard';
import { DistributionTable } from './DistributionTable';

interface ReportsPageProps {
  profile: Profile | null;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({ profile }) => {
  const reports = useReports({ profile });
  const isAdmin = profile?.role === 'admin';

  const exportHook = useDistributionExport({
    profile,
    farm: reports.farm,
    records: reports.records,
    filteredRecords: reports.filteredRecords,
    lots: reports.lots,
    supplements: reports.supplements,
    pastures: reports.pastures,
    retiros: reports.retiros,
    profiles: reports.profiles,
    transfers: reports.transfers,
    startDate: reports.startDate,
    endDate: reports.endDate,
    selectedRetiroId: reports.selectedRetiroId,
    totalKg: reports.totalKg,
    totalBags: reports.totalBags,
    uniquePastures: reports.uniquePastures,
  });

  const handleDeleteRecord = async (id: string) => {
    try {
      const { error } = await supabase.from('distributions').delete().eq('id', id);
      if (error) throw error;
      reports.clearSelection();
      await reports.refreshDistributions();
      toast.success('Lançamento excluído com sucesso!');
    } catch (err) {
      console.error('Error deleting record:', err);
      toast.error('Erro ao excluir lançamento.');
    }
  };

  const handleBulkDelete = async () => {
    if (reports.selectedIds.size === 0) return;
    try {
      const { error } = await supabase.from('distributions').delete().in('id', Array.from(reports.selectedIds));
      if (error) throw error;
      reports.clearSelection();
      await reports.refreshDistributions();
      toast.success('Lançamentos excluídos com sucesso.');
    } catch (err) {
      console.error(err);
      toast.error('Erro ao realizar exclusão em massa.');
    }
  };

  if (reports.loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <p className="text-foreground font-extrabold text-lg">Carregando histórico...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      {/* Pull-to-refresh indicator */}
      {reports.pulling && (
        <div className="flex items-center gap-2 justify-center py-2 text-signal text-sm font-semibold animate-pulse">
          <Activity className="animate-spin" size={20} />
          <span>Sincronizando...</span>
        </div>
      )}

      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-foreground">Histórico</h1>
          <p className="text-sm text-muted-foreground font-medium">Auditorias e repasses em campo.</p>
        </div>
        <div className="flex items-center gap-3">
          {reports.distStale && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-muted/10 rounded-none border border/30">
              <CloudOff size={14} className="text-muted-foreground" />
              <span className="text-xs text-muted-foreground font-bold">Dados desatualizados</span>
              <button
                onClick={() => { reports.refreshDistributions(); toast.success('Histórico atualizado!'); }}
                className="bg-transparent border-none cursor-pointer flex items-center p-0.5"
                title="Atualizar dados"
              >
                <RefreshCw size={14} className="text-muted-foreground" />
              </button>
            </div>
          )}
          <ExportPanel
            onExportPDF={exportHook.generatePDFReport}
            onExportDeviations={exportHook.generateDeviationsReport}
            onExportExcel={exportHook.handleExportExcel}
            isExporting={exportHook.isExporting}
            isExportingExcel={exportHook.isExportingExcel}
            hasRecords={reports.filteredRecords.length > 0}
          />
        </div>
      </header>

      {/* KPI Cards */}
      <StatCards
        totalBags={reports.totalBags}
        totalKg={reports.totalKg}
        uniquePastures={reports.uniquePastures}
        recordsCount={reports.filteredRecords.length}
      />

      {/* Filters */}
      <DistributionFilters
        retiros={reports.retiros}
        startDate={reports.startDate}
        endDate={reports.endDate}
        onStartDateChange={reports.setStartDate}
        onEndDateChange={reports.setEndDate}
        selectedRetiroId={reports.selectedRetiroId}
        onRetiroChange={reports.setSelectedRetiroId}
      />

      {/* Pasture Status (when retiro is selected) */}
      {reports.pastureStatus && (
        <PastureStatus
          withLaunches={reports.pastureStatus.withLaunches}
          withoutLaunches={reports.pastureStatus.withoutLaunches}
        />
      )}

      {/* Bulk Actions Toolbar (admin only) */}
      {reports.filteredRecords.length > 0 && isAdmin && (
        <div className="flex justify-between items-center bg-card px-5 py-3 rounded-none border border-border/40 mb-4 gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
              <Checkbox
                checked={reports.selectedIds.size > 0 && reports.selectedIds.size === reports.filteredRecords.length}
                onCheckedChange={reports.toggleSelectAll}
                className="h-[18px] w-[18px]"
              />
              <span className="text-xs font-extrabold text-foreground">
                {reports.selectedIds.size > 0
                  ? `${reports.selectedIds.size} SELECIONADOS`
                  : 'SELECIONAR TUDO NO FILTRO'}
              </span>
            </label>
          </div>
          {reports.selectedIds.size > 0 && (
            <Button
              variant="destructive"
              onClick={handleBulkDelete}
              className="min-h-11 gap-1.5 text-xs font-bold"
            >
              <Trash2 size={14} /> EXCLUIR SELECIONADOS
            </Button>
          )}
        </div>
      )}

      {/* Distribution List */}
      {reports.filteredRecords.length === 0 ? (
        <div className="py-10 text-center text-muted-foreground">
          Nenhum histórico encontrado para este período.
        </div>
      ) : (
        <>
          {/* Mobile: Cards */}
          <div className="grid grid-cols-1 gap-5 lg:hidden">
            {reports.filteredRecords.map((record) => (
              <DistributionCard
                key={record.id}
                record={record}
                isSelected={reports.selectedIds.has(record.id)}
                onToggle={reports.toggleSelection}
                onDelete={handleDeleteRecord}
                isAdmin={isAdmin}
                farm={reports.farm}
              />
            ))}
          </div>

          {/* Desktop: Table */}
          <div className="hidden lg:block">
            <DistributionTable
              records={reports.filteredRecords}
              selectedIds={reports.selectedIds}
              onToggle={reports.toggleSelection}
              onDelete={handleDeleteRecord}
              isAdmin={isAdmin}
            />
          </div>
        </>
      )}
    </div>
  );
};
