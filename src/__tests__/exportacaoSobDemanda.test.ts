import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const { exportToExcel, generateAuditPDF, generateDeviationsPDF, carregou } = vi.hoisted(() => ({
  exportToExcel: vi.fn().mockResolvedValue(undefined),
  generateAuditPDF: vi.fn().mockResolvedValue(undefined),
  generateDeviationsPDF: vi.fn().mockResolvedValue(undefined),
  carregou: vi.fn(),
}));
vi.mock('@/features/reports/services/exportService', () => {
  carregou();
  return { exportService: { exportToExcel, generateAuditPDF, generateDeviationsPDF } };
});
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useDistributionExport } from '@/features/reports/hooks/useDistributionExport';

const opcoes = {
  profile: null,
  farm: null,
  records: [{ id: 'r1' }],
  filteredRecords: [{ id: 'r1' }],
  lots: [],
  supplements: [],
  pastures: [],
  retiros: [],
  profiles: [],
  transfers: [],
  startDate: '2026-01-01',
  endDate: '2026-01-31',
  selectedRetiroId: 'all',
  totalKg: 0,
  totalBags: 0,
  uniquePastures: 0,
};

describe('exportação carregada sob demanda (#8)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('montar o hook não baixa o exportService; exportar sim, e a exportação funciona', async () => {
    const { result } = renderHook(() => useDistributionExport(opcoes as never));
    expect(carregou).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.handleExportExcel();
    });
    expect(exportToExcel).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.generatePDFReport();
      await result.current.generateDeviationsReport();
    });
    expect(generateAuditPDF).toHaveBeenCalledTimes(1);
    expect(generateDeviationsPDF).toHaveBeenCalledTimes(1);
  });
});
