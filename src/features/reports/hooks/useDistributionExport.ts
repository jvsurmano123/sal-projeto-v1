import { useState } from 'react';
import { toast } from 'sonner';
import type { Profile, Farm, Lot, Supplement, Retiro, Pasture } from '../../../types';

interface UseDistributionExportOptions {
  profile: Profile | null;
  farm: Farm | null;
  records: any[];
  filteredRecords: any[];
  lots: Lot[];
  supplements: Supplement[];
  pastures: any[];
  retiros: Retiro[];
  profiles: Profile[];
  transfers: any[];
  startDate: string;
  endDate: string;
  selectedRetiroId: string;
  totalKg: number;
  totalBags: number;
  uniquePastures: number;
}

/** jsPDF/jspdf-autotable/exceljs (~1,5 MB) só são baixados quando o usuário exporta (issue #8). */
const carregarExportService = async () => (await import('../services/exportService')).exportService;

export function useDistributionExport(options: UseDistributionExportOptions) {
  const {
    profile, farm, records, filteredRecords, lots, supplements,
    pastures, retiros, profiles, transfers,
    startDate, endDate, selectedRetiroId,
    totalKg, totalBags, uniquePastures
  } = options;

  const [isExporting, setIsExporting] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const generatePDFReport = async () => {
    if (filteredRecords.length === 0) return;
    setIsExporting(true);
    try {
      await (await carregarExportService()).generateAuditPDF({
        records,
        filteredRecords,
        farm,
        profile,
        startDate,
        endDate,
        lots,
        supplements,
        pastures,
        retiros,
        totalKg,
        totalBags,
        uniquePastures,
        selectedRetiroId,
      });
      toast.success('Relatório PDF gerado com sucesso!');
    } catch (err) {
      console.error('Error generating PDF:', err);
      toast.error('Erro ao gerar relatório PDF profissional.');
    } finally {
      setIsExporting(false);
    }
  };

  const generateDeviationsReport = async () => {
    setIsExporting(true);
    try {
      await (await carregarExportService()).generateDeviationsPDF({
        records,
        lots,
        supplements,
        pastures,
        retiros,
        transfers,
        farm,
        profile,
        startDate,
        endDate,
      });
      toast.success('Relatório de Desvios gerado com sucesso!');
    } catch (err) {
      console.error('Error generating PDF:', err);
      toast.error('Erro ao gerar relatório de desvios.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportExcel = async () => {
    if (filteredRecords.length === 0) return;
    setIsExportingExcel(true);
    try {
      // Passamos todos os registros do retiro (mesmo fora da data) para cálculo retroativo
      const recordsForExcel = records.filter(r =>
        selectedRetiroId === 'all' || r.retiroInfo?.id === selectedRetiroId
      );

      await (await carregarExportService()).exportToExcel({
        records: recordsForExcel,
        retiros,
        pastures: pastures as Pasture[],
        lots,
        supplements,
        profiles,
        farm,
        startDate,
        endDate,
        transfers,
      });
      toast.success('Relatório Excel gerado com sucesso!');
    } catch (err) {
      console.error('Error generating Excel:', err);
      toast.error('Erro ao gerar relatório Excel.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  return {
    isExporting,
    isExportingExcel,
    generatePDFReport,
    generateDeviationsReport,
    handleExportExcel,
  };
}
