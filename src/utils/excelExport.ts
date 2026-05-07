import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import type { DistributionLog, Retiro, Pasture, Lot, Supplement, Farm, Profile } from '../types';

interface ExportData {
  records: any[];
  retiros: Retiro[];
  pastures: any[];
  lots: Lot[];
  supplements: Supplement[];
  profiles: Profile[];
  farm: Farm | null;
  startDate: string;
  endDate: string;
}

export const exportToExcel = async ({
  records,
  retiros,
  pastures,
  lots,
  supplements,
  profiles,
  farm,
  startDate,
  endDate
}: ExportData) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Máxima Agronegócios';
  workbook.lastModifiedBy = 'Máxima Agronegócios';
  workbook.created = new Date();

  const colorDark = 'FF283B2F';
  const colorNeon = 'FF76AB3D';
  const colorBrown = 'FFB38053';
  const colorLight = 'FFF8FBF8';
  const colorGray = 'FFDDE2DD';

  const bagWeight = farm?.bag_weight_kg || 30;

  // --- ABA 1: DASHBOARD / RESUMO GERAL ---
  const dashSheet = workbook.addWorksheet('RESUMO GERAL', { views: [{ showGridLines: false }] });
  
  // Design do Dashboard
  dashSheet.getCell('B2').value = 'MÁXIMA AGRONEGÓCIOS - RELATÓRIO EXECUTIVO';
  dashSheet.getCell('B2').font = { size: 20, bold: true, color: { argb: colorDark } };
  
  dashSheet.getCell('B3').value = `Fazenda: ${farm?.name || 'N/A'} | Período: ${new Date(startDate).toLocaleDateString()} a ${new Date(endDate).toLocaleDateString()}`;
  dashSheet.getCell('B3').font = { size: 12, italic: true, color: { argb: 'FF666666' } };

  const totalBags = records.reduce((acc, curr) => acc + ((curr.cocho_bags_added || 0) + (curr.reservoir_bags_added || 0)), 0);
  const totalKg = totalBags * bagWeight;
  const uniquePastures = new Set(records.map(r => r.lot_id)).size;
  const totalAudits = records.length;

  // KPI CARDS (Simulados)
  const drawKPICard = (cell: string, label: string, value: string, color: string) => {
    const targetCell = dashSheet.getCell(cell);
    targetCell.value = label;
    targetCell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    targetCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
    targetCell.alignment = { horizontal: 'center', vertical: 'middle' };
    
    const valueCell = dashSheet.getCell(targetCell.row + 1, targetCell.col);
    valueCell.value = value;
    valueCell.font = { bold: true, size: 16, color: { argb: colorDark } };
    valueCell.alignment = { horizontal: 'center', vertical: 'middle' };
    valueCell.border = {
        bottom: { style: 'medium', color: { argb: color } },
        left: { style: 'thin', color: { argb: colorGray } },
        right: { style: 'thin', color: { argb: colorGray } }
    };
  };

  drawKPICard('B5', 'TOTAL SACOS', `${totalBags} SC`, colorNeon);
  drawKPICard('D5', 'CARGA TOTAL', `${totalKg.toLocaleString()} KG`, colorDark);
  drawKPICard('F5', 'PASTOS VISITADOS', `${uniquePastures}`, colorBrown);
  drawKPICard('H5', 'AUDITORIAS', `${totalAudits}`, 'FF444444');

  // --- ABA 2: LOGÍSTICA DETALHADA ---
  const logisticsSheet = workbook.addWorksheet('LOGÍSTICA', { views: [{ showGridLines: false, state: 'frozen', ySplit: 1 }] });
  
  logisticsSheet.columns = [
    { header: 'DATA/HORA', key: 'date', width: 22 },
    { header: 'RETIRO', key: 'retiro', width: 20 },
    { header: 'PASTO', key: 'pasture', width: 20 },
    { header: 'COCHO (SC)', key: 'cocho_bags', width: 15 },
    { header: 'RESERVATÓRIO', key: 'has_res', width: 15 },
    { header: 'RES. ANTES', key: 'res_before', width: 15 },
    { header: 'RES. ADIC.', key: 'res_added', width: 15 },
    { header: 'TOTAL SACOS', key: 'total_bags', width: 15 },
    { header: 'PESO (KG)', key: 'total_kg', width: 15 },
    { header: 'SUPLEMENTO', key: 'supp', width: 20 },
    { header: 'ENTREGUE POR', key: 'user', width: 25 },
    { header: 'COORDENADAS', key: 'coords', width: 25 },
  ];

  logisticsSheet.getRow(1).height = 30;
  logisticsSheet.getRow(1).eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorDark } };
    cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = { bottom: { style: 'medium', color: { argb: colorNeon } } };
  });

  records.forEach((r, idx) => {
    const totalBagsRow = (r.cocho_bags_added || 0) + (r.reservoir_bags_added || 0);
    const lot = lots.find(l => l.id === r.lot_id);
    const supp = supplements.find(s => s.id === lot?.supplement_id);
    const user = profiles.find(p => p.id === r.delivered_by);

    const row = logisticsSheet.addRow({
      date: new Date(r.delivery_date).toLocaleString(),
      retiro: r.retiroInfo?.name || 'N/A',
      pasture: r.pastureInfo?.name || 'N/A',
      cocho_bags: r.cocho_bags_added || 0,
      has_res: r.has_reservoir ? 'SIM' : 'NÃO',
      res_before: r.reservoir_bags_before || 0,
      res_added: r.reservoir_bags_added || 0,
      total_bags: totalBagsRow,
      total_kg: totalBagsRow * bagWeight,
      supp: supp?.name || 'N/A',
      user: user?.full_name || 'N/A',
      coords: r.latitude && r.longitude ? `${r.latitude.toFixed(5)}, ${r.longitude.toFixed(5)}` : 'N/A'
    });

    if (idx % 2 === 0) {
      row.eachCell(cell => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorLight } }; });
    }
  });

  // --- ABA 3: DESVIOS E PERFORMANCE ---
  const deviationsSheet = workbook.addWorksheet('DESVIOS', { views: [{ showGridLines: false, state: 'frozen', ySplit: 1 }] });
  
  deviationsSheet.columns = [
    { header: 'RETIRO', key: 'retiro', width: 20 },
    { header: 'PASTO', key: 'pasture', width: 20 },
    { header: 'CAB', key: 'animals', width: 10 },
    { header: 'DIAS', key: 'days', width: 10 },
    { header: 'ESP. TOTAL (KG)', key: 'exp_kg', width: 18 },
    { header: 'REAL. TOTAL (KG)', key: 'real_kg', width: 18 },
    { header: 'ESP. (g/cab/dia)', key: 'exp_g', width: 18 },
    { header: 'REAL. (g/cab/dia)', key: 'real_g', width: 18 },
    { header: 'DESVIO (%)', key: 'deviation', width: 15 },
    { header: 'STATUS', key: 'status', width: 25 },
  ];

  deviationsSheet.getRow(1).height = 30;
  deviationsSheet.getRow(1).eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorDark } };
    cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  const startPeriod = new Date(startDate + 'T00:00:00');
  const endPeriod = new Date(endDate + 'T23:59:59');

  lots.forEach((lot, idx) => {
    const lotCreatedAt = new Date(lot.created_at || '1970-01-01T00:00:00');
    const effectiveStart = lotCreatedAt > startPeriod ? lotCreatedAt : startPeriod;
    const effectiveEnd = endPeriod;
    
    if (effectiveStart > effectiveEnd || !lot.animal_count || lot.animal_count <= 0) return;
    
    const numDays = Math.max(1, Math.ceil((effectiveEnd.getTime() - effectiveStart.getTime()) / (1000 * 60 * 60 * 24)));
    
    let expectedGcabDay = 0;
    if (lot.supplement_id) {
       const supp = supplements.find(s => s.id === lot.supplement_id);
       if (supp) expectedGcabDay = supp.consumption_g_day;
    } else if (lot.weekly_consumption_kg) {
       expectedGcabDay = ((lot.weekly_consumption_kg / 7) * 1000) / lot.animal_count;
    }
    
    if (!expectedGcabDay) return;
    
    const expectedTotalKg = (lot.animal_count * expectedGcabDay * numDays) / 1000;
    
    const deliveredKg = records.filter(r => {
      if (r.lot_id !== lot.id) return false;
      const d = new Date(r.delivery_date);
      return d >= startPeriod && d <= endPeriod;
    }).reduce((sum, r) => sum + r.amount_delivered_kg, 0);
    
    const deliveredGcabDay = (deliveredKg * 1000) / (lot.animal_count * numDays);
    const deviationPercent = expectedGcabDay > 0 ? ((deliveredGcabDay - expectedGcabDay) / expectedGcabDay) * 100 : 0;
    
    const pasture = pastures.find(p => p.id === lot.pasture_id);
    const retiro = retiros.find(r => r.id === pasture?.retiro_id);
    
    if (!retiro) return;

    const row = deviationsSheet.addRow({
      retiro: retiro.name,
      pasture: pasture?.name || 'N/A',
      animals: lot.animal_count,
      days: numDays,
      exp_kg: Math.round(expectedTotalKg),
      real_kg: Math.round(deliveredKg),
      exp_g: Math.round(expectedGcabDay),
      real_g: Math.round(deliveredGcabDay),
      deviation: Number((deviationPercent / 100).toFixed(4)),
      status: Number((deviationPercent / 100).toFixed(4))
    });

    if (idx % 2 === 0) {
       row.eachCell(cell => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorLight } }; });
    }

    const devCell = row.getCell('deviation');
    devCell.numFmt = '0.0%';
    if (Math.abs(deviationPercent) > 15) {
       devCell.font = { color: { argb: 'FFFF0000' }, bold: true };
    }
  });

  if (deviationsSheet.rowCount > 1) {
    deviationsSheet.addConditionalFormatting({
      ref: `J2:J${deviationsSheet.rowCount}`,
      rules: [
        {
          type: 'dataBar',
          cfvo: [{ type: 'min' }, { type: 'max' }],
          color: { argb: colorNeon },
          showValue: false
        }
      ]
    });
  }

  // --- ABAS POR RETIRO ---
  retiros.forEach(retiro => {
    const retiroRecords = records.filter(r => r.retiroInfo?.id === retiro.id);
    if (retiroRecords.length === 0) return;

    const sheetName = retiro.name.substring(0, 31).toUpperCase();
    const retiroSheet = workbook.addWorksheet(sheetName, { views: [{ showGridLines: false, state: 'frozen', ySplit: 1 }] });
    
    retiroSheet.columns = [
      { header: 'DATA/HORA', key: 'date', width: 22 },
      { header: 'PASTO', key: 'pasture', width: 20 },
      { header: 'LOTE', key: 'lot', width: 20 },
      { header: 'SACOS', key: 'bags', width: 12 },
      { header: 'PESO (KG)', key: 'kg', width: 12 },
      { header: 'QUAL. COCHO', key: 'quality', width: 15 },
      { header: 'USUÁRIO', key: 'user', width: 20 },
    ];

    retiroSheet.getRow(1).height = 25;
    retiroSheet.getRow(1).eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorNeon } };
      cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    retiroRecords.forEach((r, idx) => {
      const totalBagsRow = (r.cocho_bags_added || 0) + (r.reservoir_bags_added || 0);
      const user = profiles.find(p => p.id === r.delivered_by);
      const row = retiroSheet.addRow({
        date: new Date(r.delivery_date).toLocaleString(),
        pasture: r.pastureInfo?.name || 'N/A',
        lot: r.lotInfo?.name || 'N/A',
        bags: totalBagsRow,
        kg: totalBagsRow * bagWeight,
        quality: r.cocho_quality === 'good' ? 'BOA' : 'RUIM',
        user: user?.full_name || 'N/A'
      });
      if (idx % 2 === 0) row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorLight } };
    });
  });

  // Final adjustments for all sheets
  workbook.eachSheet(sheet => {
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: sheet.columnCount }
    };
    sheet.getRow(1).alignment = { horizontal: 'center', vertical: 'middle' };
  });

  const buffer = await workbook.xlsx.writeBuffer();
  saveAs(new Blob([buffer]), `RELATORIO_COMPLETO_MAXIMA_${farm?.name || 'FAZENDA'}_${startDate}.xlsx`);
};
