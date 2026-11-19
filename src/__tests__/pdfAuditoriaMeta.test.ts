/**
 * Issue #16 / #13: o PDF de auditoria desenha a meta do rebanho DA ÉPOCA e as barras
 * semanais fecham com o KPI. Usa um jsPDF falso que só registra os textos desenhados.
 */
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';

const textos: string[] = [];
vi.mock('jspdf', () => {
  class FakeDoc {
    internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 }, getNumberOfPages: () => 1 };
    lastAutoTable = { finalY: 100 };
    constructor() {
      return new Proxy(this, {
        get: (alvo, nome) => {
          if (nome in alvo) return (alvo as never)[nome];
          if (nome === 'text') return (t: unknown) => { textos.push(Array.isArray(t) ? t.join(' ') : String(t)); };
          if (nome === 'getTextWidth') return () => 10;
          return () => undefined;
        },
      });
    }
  }
  return { jsPDF: FakeDoc };
});
vi.mock('jspdf-autotable', () => ({ default: () => undefined }));
vi.mock('file-saver', () => ({ saveAs: () => undefined }));

import { exportService } from '@/features/reports/services/exportService';

const tzOriginal = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'America/Sao_Paulo';
  // O logo nunca "carrega" no jsdom: dispara onerror para a geração seguir.
  Object.defineProperty(globalThis.Image.prototype, 'src', {
    set() { setTimeout(() => (this as HTMLImageElement).onerror?.(new Event('error')), 0); },
    configurable: true,
  });
});
afterAll(() => {
  if (tzOriginal === undefined) delete process.env.TZ;
  else process.env.TZ = tzOriginal;
});

describe('PDF de auditoria: meta com o rebanho da época', () => {
  it('janeiro com 200 cabeças a 80 g (hoje 100): meta do período 496 kg (não 248) e barras que fecham com o total', async () => {
    textos.length = 0;
    const lot = { id: 'L1', name: 'Lote', animal_count: 100, pasture_id: 'p1', supplement_id: 's1', created_at: '2025-06-01T12:00:00Z' };
    const registro = (id: string, kg: number, delivery_date: string) => ({
      id, lot_id: 'L1', amount_delivered_kg: kg, delivery_date, cocho_bags_added: 1, reservoir_bags_added: 0,
      lotInfo: lot, pastureInfo: { id: 'p1', name: 'P1' }, retiroInfo: { id: 'r1', name: 'R1' },
    });
    const filtrados = [
      registro('a', 100, '2026-01-05T13:00:00+00:00'),
      registro('b', 300, '2026-02-01T01:00:00+00:00'), // 31/01 22h local: último dia (entra)
    ];
    await exportService.generateAuditPDF({
      records: filtrados, filteredRecords: filtrados, farm: null, profile: null,
      startDate: '2026-01-01', endDate: '2026-01-31',
      lots: [lot as never], supplements: [{ id: 's1', consumption_g_day: 80 } as never],
      pastures: [{ id: 'p1', retiro_id: 'r1' }], retiros: [], totalKg: 400, totalBags: 2, pastosAtendidos: 1,
      transfers: [{ pasture_origem_id: 'p1', quantidade_total: 100, destinos: [{ pasture_destino_id: 'p2', quantidade: 100 }], created_at: '2026-02-15T15:00:00Z' }],
    } as never);

    expect(textos).toContain('496'); // meta do período (barra "31 dias")
    expect(textos).not.toContain('248'); // o erro antigo
    expect(textos).toContain('400'); // realizado do período = KPI
    // semana 5 (29 a 31/01) tem a entrega das 22h do último dia: 300 kg
    expect(textos).toContain('300');
  });
});
