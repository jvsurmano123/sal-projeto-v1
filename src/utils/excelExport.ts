import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import type { DistributionLog, Retiro, Pasture, Lot, Supplement, Farm } from '../types';

interface ExportData {
  records: any[];
  retiros: Retiro[];
  pastures: any[];
  lots: Lot[];
  supplements: Supplement[];
  farm: Farm | null;
  startDate: string;
  endDate: string;
}

/**
 * Função para buscar a logo e converter para base64 para o ExcelJS
 */
const getLogoBase64 = async (url: string): Promise<string | null> => {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    return null;
  }
};

export const exportToExcel = async ({
  records,
  retiros,
  pastures,
  lots,
  supplements,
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
  const colorGray = 'FFEEEEEE';

  const bagWeight = farm?.bag_weight_kg || 30;
  const logoBase64 = await getLogoBase64('/SUBLOGO PNG 2.png');

  // Helper para adicionar cabeçalho estilizado com logo
  const addSheetHeader = (sheet: ExcelJS.Worksheet, title: string) => {
    // Espaço para a logo e título
    sheet.getRow(1).height = 40;
    sheet.mergeCells('A1:C1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = title;
    titleCell.font = { name: 'Arial Black', size: 16, color: { argb: colorDark } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'left' };

    sheet.mergeCells('D1:F1');
    const periodCell = sheet.getCell('D1');
    periodCell.value = `PERÍODO: ${new Date(startDate + 'T00:00:00').toLocaleDateString()} ATÉ ${new Date(endDate + 'T00:00:00').toLocaleDateString()}`;
    periodCell.font = { bold: true, color: { argb: 'FF666666' } };
    periodCell.alignment = { vertical: 'middle', horizontal: 'right' };

    // Adiciona logo se existir
    if (logoBase64) {
      const imageId = workbook.addImage({
        base64: logoBase64,
        extension: 'png',
      });
      // Coloca a logo no canto superior direito (ajustando conforme as colunas)
      sheet.addImage(imageId, {
        tl: { col: sheet.columnCount - 1, row: 0 },
        ext: { width: 40, height: 40 }
      });
    }

    sheet.addRow([]); // Espaço vazio
  };

  const applyZebraStyle = (sheet: ExcelJS.Worksheet, startRow: number) => {
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber <= startRow) return;
      if (rowNumber % 2 === 0) {
        row.eachCell((cell) => {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9F9F9' } };
        });
      }
      row.eachCell((cell) => {
        cell.border = {
          bottom: { style: 'thin', color: { argb: 'FFDDDDDD' } }
        };
      });
    });
  };

  // --- ABA LOGÍSTICA (COMPLETA) ---
  const logisticsSheet = workbook.addWorksheet('LOGÍSTICA COMPLETA', { views: [{ showGridLines: false }] });
  addSheetHeader(logisticsSheet, 'RELATÓRIO DE LOGÍSTICA E DISTRIBUIÇÃO');

  const logHeaderRow = 3;
  const logCols = [
    { header: 'DATA/HORA', key: 'date', width: 20 },
    { header: 'RETIRO', key: 'retiro', width: 18 },
    { header: 'PASTO', key: 'pasture', width: 18 },
    { header: 'LOTE', key: 'lot', width: 15 },
    { header: 'ANIMAIS', key: 'animals', width: 10 },
    { header: 'SUPLEMENTO', key: 'supplement', width: 20 },
    { header: 'COCHO (SC)', key: 'cocho_bags', width: 12 },
    { header: 'RESERVATÓRIO', key: 'has_res', width: 12 },
    { header: 'RES. ANTES (SC)', key: 'res_before', width: 15 },
    { header: 'RES. ADIC. (SC)', key: 'res_added', width: 15 },
    { header: 'QUAL. COCHO', key: 'quality', width: 12 },
    { header: 'TOTAL SACOS', key: 'total_bags', width: 12 },
    { header: 'PESO TOTAL (KG)', key: 'total_kg', width: 15 },
    { header: 'LATITUDE', key: 'lat', width: 12 },
    { header: 'LONGITUDE', key: 'lng', width: 12 },
  ];
  
  logisticsSheet.getRow(logHeaderRow).values = logCols.map(c => c.header);
  logisticsSheet.columns = logCols;

  logisticsSheet.getRow(logHeaderRow).eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorDark } };
    cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  records.forEach(r => {
    const totalBags = (r.cocho_bags_added || 0) + (r.reservoir_bags_added || 0);
    const supp = r.lotInfo?.supplement_id ? supplements.find(s => s.id === r.lotInfo.supplement_id) : null;
    
    logisticsSheet.addRow({
      date: new Date(r.delivery_date).toLocaleString(),
      retiro: r.retiroInfo?.name || 'N/A',
      pasture: r.pastureInfo?.name || 'N/A',
      lot: r.lotInfo?.name || 'N/A',
      animals: r.lotInfo?.animal_count || 0,
      supplement: supp?.name || 'N/A',
      cocho_bags: r.cocho_bags_added || 0,
      has_res: r.has_reservoir ? 'SIM' : 'NÃO',
      res_before: r.reservoir_bags_before || 0,
      res_added: r.reservoir_bags_added || 0,
      quality: r.cocho_quality === 'good' ? 'BOA' : 'RUIM',
      total_bags: totalBags,
      total_kg: totalBags * bagWeight,
      lat: r.latitude || '-',
      lng: r.longitude || '-'
    });
  });
  applyZebraStyle(logisticsSheet, logHeaderRow);

  // --- ABA DESVIOS (DETALHADA) ---
  const deviationsSheet = workbook.addWorksheet('DESVIOS DE CONSUMO', { views: [{ showGridLines: false }] });
  addSheetHeader(deviationsSheet, 'RELATÓRIO DE DESVIOS E PERFORMANCE');

  const devHeaderRow = 3;
  const devCols = [
    { header: 'RETIRO', key: 'retiro', width: 18 },
    { header: 'PASTO', key: 'pasture', width: 18 },
    { header: 'LOTE', key: 'lot', width: 15 },
    { header: 'ANIMAIS', key: 'animals', width: 10 },
    { header: 'DIAS', key: 'days', width: 8 },
    { header: 'ESP. (g/cab/d)', key: 'exp_g', width: 15 },
    { header: 'REAL. (g/cab/d)', key: 'real_g', width: 15 },
    { header: 'ESP. TOTAL (KG)', key: 'exp_kg', width: 15 },
    { header: 'REAL. TOTAL (KG)', key: 'real_kg', width: 15 },
    { header: 'DESVIO (%)', key: 'deviation', width: 12 },
    { header: 'STATUS', key: 'status', width: 15 },
    { header: 'INDICADOR', key: 'visual', width: 20 },
  ];

  deviationsSheet.getRow(devHeaderRow).values = devCols.map(c => c.header);
  deviationsSheet.columns = devCols;

  deviationsSheet.getRow(devHeaderRow).eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorDark } };
    cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  const startPeriod = new Date(startDate + 'T00:00:00');
  const endPeriod = new Date(endDate + 'T23:59:59');

  lots.forEach(lot => {
    const lotCreatedAt = new Date(lot.created_at || '1970-01-01T00:00:00');
    const effectiveStart = lotCreatedAt > startPeriod ? lotCreatedAt : startPeriod;
    const numDays = Math.max(1, Math.ceil((endPeriod.getTime() - effectiveStart.getTime()) / (1000 * 60 * 60 * 24)));
    
    if (lot.animal_count <= 0) return;

    let expectedGcabDay = 0;
    if (lot.supplement_id) {
       const supp = supplements.find(s => s.id === lot.supplement_id);
       if (supp) expectedGcabDay = supp.consumption_g_day;
    } else if (lot.weekly_consumption_kg) {
       expectedGcabDay = ((lot.weekly_consumption_kg / 7) * 1000) / lot.animal_count;
    }
    
    if (!expectedGcabDay) return;
    
    const deliveredKg = records.filter(r => {
      if (r.lot_id !== lot.id) return false;
      const d = new Date(r.delivery_date);
      return d >= startPeriod && d <= endPeriod;
    }).reduce((sum, r) => sum + r.amount_delivered_kg, 0);
    
    const expectedTotalKg = (lot.animal_count * expectedGcabDay * numDays) / 1000;
    const deliveredGcabDay = (deliveredKg * 1000) / (lot.animal_count * numDays);
    const deviationPercent = ((deliveredGcabDay - expectedGcabDay) / expectedGcabDay) * 100;
    
    const pasture = pastures.find(p => p.id === lot.pasture_id);
    const retiro = retiros.find(r => r.id === pasture?.retiro_id);
    if (!retiro) return;

    const row = deviationsSheet.addRow({
      retiro: retiro.name,
      pasture: pasture?.name || 'N/A',
      lot: lot.name,
      animals: lot.animal_count,
      days: numDays,
      exp_g: Math.round(expectedGcabDay),
      real_g: Math.round(deliveredGcabDay),
      exp_kg: Math.round(expectedTotalKg),
      real_kg: Math.round(deliveredKg),
      deviation: Number((deviationPercent / 100).toFixed(4)),
      status: deviationPercent > 10 ? 'ACIMA' : deviationPercent < -10 ? 'ABAIXO' : 'IDEAL',
      visual: Number((deviationPercent / 100).toFixed(4))
    });

    const devCell = row.getCell('deviation');
    devCell.numFmt = '0.0%';
    const statusCell = row.getCell('status');
    if (deviationPercent > 10) {
      statusCell.font = { color: { argb: 'FFFF0000' }, bold: true };
    } else if (deviationPercent < -10) {
      statusCell.font = { color: { argb: 'FFFF9900' }, bold: true };
    } else {
      statusCell.font = { color: { argb: 'FF008000' }, bold: true };
    }
  });

  if (deviationsSheet.rowCount > devHeaderRow) {
    deviationsSheet.addConditionalFormatting({
      ref: `L${devHeaderRow + 1}:L${deviationsSheet.rowCount}`,
      rules: [{
          type: 'dataBar',
          cfvo: [{ type: 'min', value: -0.5 }, { type: 'max', value: 0.5 }],
          color: { argb: colorNeon },
          showValue: false
      }]
    });
  }
  applyZebraStyle(deviationsSheet, devHeaderRow);

  // --- ABAS POR RETIRO ---
  retiros.forEach(retiro => {
    const retiroRecords = records.filter(r => r.retiroInfo?.id === retiro.id);
    if (retiroRecords.length === 0) return;

    const sheetName = retiro.name.substring(0, 31).toUpperCase();
    const rSheet = workbook.addWorksheet(sheetName, { views: [{ showGridLines: false }] });
    addSheetHeader(rSheet, `DETALHAMENTO: ${sheetName}`);

    const rHeaderRow = 3;
    const rCols = [
      { header: 'DATA/HORA', key: 'date', width: 20 },
      { header: 'PASTO', key: 'pasture', width: 18 },
      { header: 'LOTE', key: 'lot', width: 15 },
      { header: 'SACOS', key: 'bags', width: 10 },
      { header: 'PESO (KG)', key: 'kg', width: 12 },
      { header: 'QUALIDADE', key: 'quality', width: 12 },
      { header: 'RESERVATÓRIO', key: 'res', width: 15 },
    ];
    rSheet.getRow(rHeaderRow).values = rCols.map(c => c.header);
    rSheet.columns = rCols;

    rSheet.getRow(rHeaderRow).eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorNeon } };
      cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    retiroRecords.forEach(r => {
      const totalBags = (r.cocho_bags_added || 0) + (r.reservoir_bags_added || 0);
      rSheet.addRow({
        date: new Date(r.delivery_date).toLocaleString(),
        pasture: r.pastureInfo?.name || 'N/A',
        lot: r.lotInfo?.name || 'N/A',
        bags: totalBags,
        kg: totalBags * bagWeight,
        quality: r.cocho_quality === 'good' ? 'BOA' : 'RUIM',
        res: r.has_reservoir ? `Adic: ${r.reservoir_bags_added || 0}` : '-'
      });
    });
    applyZebraStyle(rSheet, rHeaderRow);
  });

  // Estilização Final de Todas as Abas
  workbook.eachSheet(sheet => {
    // Congelar cabeçalhos
    sheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 3, showGridLines: false }];
    
    // Auto Filtro
    sheet.autoFilter = {
      from: { row: 3, column: 1 },
      to: { row: 3, column: sheet.columnCount }
    };

    // Alinhamento central para a maioria das colunas
    sheet.eachRow((row, rowNumber) => {
      row.eachCell((cell) => {
        if (!cell.alignment) cell.alignment = { vertical: 'middle', horizontal: 'center' };
      });
    });
  });

  // Salvar
  const buffer = await workbook.xlsx.writeBuffer();
  saveAs(new Blob([buffer]), `Relatorio_Master_Maxima_${new Date().toISOString().split('T')[0]}.xlsx`);
};
