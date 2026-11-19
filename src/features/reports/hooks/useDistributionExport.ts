import { useState } from 'react';
import { toast } from 'sonner';
import type { Profile, Farm, Lot, Supplement, Retiro, Pasture } from '../../../types';
import type { Escopo } from '../../../lib/bancoLocal';
import type { MorteParaEfetivo, NascimentoParaEfetivo } from '@/entities/lots/efetivoDoRebanho';
import { carregarMovimentosDoAparelho, carregarMovimentosDoServidor } from '@/features/dashboard/hooks/movimentosDoRebanho';

/**
 * Mortes e nascimentos desde `desde`: o desvio de ração reconstrói o rebanho de hoje para trás
 * e precisa desfazê-los. Online busca no servidor; sem rede (ou servidor fora) usa o aparelho.
 */
async function carregarMovimentos(
  farmId: string | null | undefined,
  escopo: Escopo | null | undefined,
  desde: string,
): Promise<{ mortes: MorteParaEfetivo[]; nascimentos: NascimentoParaEfetivo[] }> {
  if (!farmId) return { mortes: [], nascimentos: [] };
  if (navigator.onLine) {
    try {
      return await carregarMovimentosDoServidor(farmId, desde);
    } catch (e) {
      console.error('[useDistributionExport] mortes/nascimentos do servidor:', e);
    }
  }
  if (!escopo) throw new Error('Sem mortes e nascimentos para calcular o desvio (sem rede e sem dados do aparelho).');
  return carregarMovimentosDoAparelho(escopo, farmId);
}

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
  escopo?: Escopo | null;
  startDate: string;
  endDate: string;
  selectedRetiroId: string;
  totalKg: number;
  totalBags: number;
  pastosAtendidos: number;
}

/** jsPDF/jspdf-autotable/exceljs (~1,5 MB) só são baixados quando o usuário exporta (issue #8). */
const carregarExportService = async () => (await import('../services/exportService')).exportService;

export function useDistributionExport(options: UseDistributionExportOptions) {
  const {
    profile, farm, records, filteredRecords, lots, supplements,
    pastures, retiros, profiles, transfers, escopo,
    startDate, endDate, selectedRetiroId,
    totalKg, totalBags, pastosAtendidos
  } = options;

  const [isExporting, setIsExporting] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const generatePDFReport = async () => {
    if (filteredRecords.length === 0) return;
    setIsExporting(true);
    try {
      const movimentos = await carregarMovimentos(profile?.farm_id, escopo, startDate);
      await (await carregarExportService()).generateAuditPDF({
        ...movimentos,
        transfers,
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
        pastosAtendidos,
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
      const movimentos = await carregarMovimentos(profile?.farm_id, escopo, startDate);
      await (await carregarExportService()).generateDeviationsPDF({
        ...movimentos,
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

      const movimentos = await carregarMovimentos(profile?.farm_id, escopo, startDate);
      await (await carregarExportService()).exportToExcel({
        ...movimentos,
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
