import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import type { Retiro, Pasture, Lot, Supplement, Profile } from '../../../types';
import { comSaidaDoArquivamento } from '@/entities/lots/arquivamento';

interface ExportData {
  records: any[];
  retiros: Retiro[];
  pastures: Pasture[];
  lots: Lot[];
  supplements: Supplement[];
  profiles: Profile[];
  farm: { name: string; bag_weight_kg: number } | null;
  startDate: string;
  endDate: string;
  transfers?: any[];
}

// Função auxiliar para carregar imagem do diretório public
const getImageAsBuffer = async (url: string): Promise<ArrayBuffer | null> => {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    return await response.arrayBuffer();
  } catch (e) {
    console.error('Erro ao carregar imagem:', e);
    return null;
  }
};

// Função para gerar um gráfico de barras simples via Canvas
const generateChartImage = (data: { label: string, value: number }[], title: string): string => {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Background
  ctx.fillStyle = '#f8fbf8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Title
  ctx.fillStyle = '#283b2f';
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvas.width / 2, 40);

  const padding = 60;
  const chartWidth = canvas.width - padding * 2;
  const chartHeight = canvas.height - padding * 2;
  const maxVal = Math.max(...data.map(d => d.value), 1);

  const barWidth = (chartWidth / data.length) * 0.7;
  const spacing = (chartWidth / data.length) * 0.3;

  data.forEach((d, i) => {
    const h = (d.value / maxVal) * chartHeight;
    const x = padding + i * (barWidth + spacing) + spacing / 2;
    const y = canvas.height - padding - h;

    // Bar shadow
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    ctx.fillRect(x + 3, y + 3, barWidth, h);

    // Bar
    const gradient = ctx.createLinearGradient(x, y, x, y + h);
    gradient.addColorStop(0, '#76ab3d');
    gradient.addColorStop(1, '#5a8a2d');
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, barWidth, h);

    // Label
    ctx.fillStyle = '#283b2f';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    const shortLabel = d.label.length > 10 ? d.label.substring(0, 8) + '...' : d.label;
    ctx.fillText(shortLabel, x + barWidth / 2, canvas.height - padding + 20);

    // Value
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Arial';
    if (h > 20) {
      ctx.fillText(Math.round(d.value).toString(), x + barWidth / 2, y + 15);
    } else {
      ctx.fillStyle = '#283b2f';
      ctx.fillText(Math.round(d.value).toString(), x + barWidth / 2, y - 5);
    }
  });

  // Axis
  ctx.strokeStyle = '#283b2f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padding, padding);
  ctx.lineTo(padding, canvas.height - padding);
  ctx.lineTo(canvas.width - padding, canvas.height - padding);
  ctx.stroke();

  return canvas.toDataURL('image/png');
};

export const exportToExcel = async ({
  records,
  retiros,
  pastures,
  lots,
  supplements,
  profiles,
  farm,
  startDate,
  endDate,
  transfers
}: ExportData) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Máxima Agronegócios';
  
  const colorDark = 'FF283B2F';
  const colorNeon = 'FF76AB3D';
  const colorBrown = 'FFB38053';
  const colorGray = 'FFDDE2DD';

  const bagWeight = farm?.bag_weight_kg || 30;

  // --- ABA 1: DASHBOARD ---
  const dashSheet = workbook.addWorksheet('RESUMO EXECUTIVO', { views: [{ showGridLines: false }] });
  
  // Adicionar Logo
  const logoBuffer = await getImageAsBuffer('/SUBLOGO PNG 2.png');
  if (logoBuffer) {
    const logoId = workbook.addImage({
      buffer: logoBuffer,
      extension: 'png',
    });
    dashSheet.addImage(logoId, {
      tl: { col: 1, row: 1 },
      ext: { width: 120, height: 120 }
    });
  }

  dashSheet.getCell('D3').value = 'RELATÓRIO DE SUPLEMENTAÇÃO';
  dashSheet.getCell('D3').font = { size: 24, bold: true, color: { argb: colorDark } };
  
  dashSheet.getCell('D4').value = `Fazenda: ${farm?.name || 'N/A'} | Período: ${new Date(startDate).toLocaleDateString()} a ${new Date(endDate).toLocaleDateString()}`;
  dashSheet.getCell('D4').font = { size: 12, italic: true, color: { argb: 'FF666666' } };

  const startP = new Date(startDate + 'T00:00:00');
  const endP = new Date(endDate + 'T23:59:59');

  // Filtrar registros para o período (usado nas outras abas)
  const filteredRecords = records.filter(r => {
    const d = new Date(r.delivery_date);
    return d >= startP && d <= endP;
  });

  // KPIs baseados nos registros filtrados
  const totalBags = filteredRecords.reduce((acc, curr) => acc + ((curr.cocho_bags_added || 0) + (curr.reservoir_bags_added || 0)), 0);
  const totalKg = totalBags * bagWeight;
  const uniquePastures = new Set(filteredRecords.map(r => r.lot_id)).size;
  const totalAudits = filteredRecords.length;

  const drawKPICard = (col: number, label: string, value: string, color: string) => {
    const row = 8;
    const cell = dashSheet.getCell(row, col);
    cell.value = label;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    
    const valCell = dashSheet.getCell(row + 1, col);
    valCell.value = value;
    valCell.font = { bold: true, size: 20, color: { argb: colorDark } };
    valCell.alignment = { horizontal: 'center', vertical: 'middle' };
    valCell.border = {
        top: { style: 'thin', color: { argb: colorGray } },
        left: { style: 'thin', color: { argb: colorGray } },
        bottom: { style: 'medium', color: { argb: color } },
        right: { style: 'thin', color: { argb: colorGray } }
    };
  };

  drawKPICard(2, 'TOTAL SACOS', `${totalBags} SC`, colorNeon);
  drawKPICard(4, 'CARGA TOTAL', `${totalKg.toLocaleString()} KG`, colorDark);
  drawKPICard(6, 'PASTOS ATENDIDOS', `${uniquePastures}`, colorBrown);
  drawKPICard(8, 'AUDITORIAS', `${totalAudits}`, 'FF444444');

  // Adicionar Gráfico de Consumo por Retiro
  const retiroAgg = new Map<string, number>();
  filteredRecords.forEach(r => {
    const name = r.retiroInfo?.name || 'N/A';
    const amount = (r.cocho_bags_added || 0) + (r.reservoir_bags_added || 0);
    retiroAgg.set(name, (retiroAgg.get(name) || 0) + amount);
  });
  
  const chartData = Array.from(retiroAgg.entries()).map(([label, value]) => ({ label, value }));
  if (chartData.length > 0) {
    const chartBase64 = generateChartImage(chartData, 'DISTRIBUIÇÃO POR RETIRO (SACOS)');
    const chartId = workbook.addImage({
      base64: chartBase64,
      extension: 'png',
    });
    dashSheet.addImage(chartId, {
      tl: { col: 1, row: 12 },
      ext: { width: 500, height: 300 }
    });
  }

  // --- ABA: LOGÍSTICA ---
  const logSheet = workbook.addWorksheet('LOGÍSTICA', { views: [{ state: 'frozen', ySplit: 1 }] });
  logSheet.columns = [
    { header: 'DATA/HORA', key: 'date', width: 22 },
    { header: 'RETIRO', key: 'retiro', width: 15 },
    { header: 'PASTO', key: 'pasture', width: 15 },
    { header: 'COCHO (SC)', key: 'cocho', width: 12 },
    { header: 'RES. ADIC.', key: 'res', width: 12 },
    { header: 'TOTAL (SC)', key: 'total', width: 12 },
    { header: 'PESO (KG)', key: 'kg', width: 12 },
    { header: 'ENTREGUE POR', key: 'user', width: 20 },
  ];
  logSheet.getRow(1).eachCell(c => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorDark } };
    c.font = { color: { argb: 'FFFFFFFF' }, bold: true };
  });
  filteredRecords.forEach(r => {
    const tb = (r.cocho_bags_added || 0) + (r.reservoir_bags_added || 0);
    logSheet.addRow({
      date: new Date(r.delivery_date).toLocaleString(),
      retiro: r.retiroInfo?.name || 'N/A',
      pasture: r.pastureInfo?.name || 'N/A',
      cocho: r.cocho_bags_added || 0,
      res: r.reservoir_bags_added || 0,
      total: tb,
      kg: tb * bagWeight,
      user: profiles.find(p => p.id === r.delivered_by)?.full_name || 'N/A'
    });
  });

  // --- ABA: DESVIOS ---
  const devSheet = workbook.addWorksheet('DESVIOS', { views: [{ state: 'frozen', ySplit: 1 }] });
  devSheet.columns = [
    { header: 'RETIRO', key: 'retiro', width: 15 },
    { header: 'PASTO', key: 'pasture', width: 15 },
    { header: 'LOTE', key: 'lot', width: 15 },
    { header: 'CAB', key: 'animals', width: 8 },
    { header: 'DIAS', key: 'days', width: 8 },
    { header: 'ESP. (g)', key: 'exp_g', width: 12 },
    { header: 'REAL. (g)', key: 'real_g', width: 12 },
    { header: 'DESVIO (%)', key: 'dev', width: 12 },
    { header: 'ANÁLISE VISUAL', key: 'visual', width: 20 },
  ];
  devSheet.getRow(1).eachCell(c => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorDark } };
    c.font = { color: { argb: 'FFFFFFFF' }, bold: true };
  });

  lots.forEach(lot => {
    let expG = 0;
    if (lot.supplement_id) expG = supplements.find(s => s.id === lot.supplement_id)?.consumption_g_day || 0;
    else if (lot.weekly_consumption_kg) expG = ((lot.weekly_consumption_kg / 7) * 1000) / (lot.animal_count || 1);
    
    if (!expG) return;
    
    // Gerar a lista de dias do período
    const daysList: Date[] = [];
    let tempDate = new Date(startP);
    while (tempDate <= endP) {
      daysList.push(new Date(tempDate));
      tempDate.setDate(tempDate.getDate() + 1);
    }

    // Filtrar transferências concluídas deste pasto no período
    const transferenciasDoPasto = (transfers || [])
      .filter((t: any) => t.pasture_origem_id === lot.pasture_id || 
                   (t.destinos && t.destinos.some((d: any) => d.pasture_destino_id === lot.pasture_id)))
      .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    // Lote arquivado: os animais zerados contam até a data do arquivamento
    const lotTransfers = comSaidaDoArquivamento(lot, transferenciasDoPasto);

    let runningCount = lot.animal_count || 0;
    let lotAnimalDays = 0;
    let transferIdx = 0;

    // Percorre os dias do mês de trás para frente para reconstruir o histórico de animais
    for (let i = daysList.length - 1; i >= 0; i--) {
      const day = daysList[i];
      const dayStr = day.toISOString().split('T')[0];
      const dayStart = new Date(dayStr + 'T00:00:00');
      const dayEnd = new Date(dayStr + 'T23:59:59');

      while (transferIdx < lotTransfers.length) {
        const t = lotTransfers[transferIdx];
        const transferDate = new Date(t.created_at);
        
        if (transferDate >= dayStart) {
          if (t.pasture_origem_id === lot.pasture_id) {
            runningCount += t.quantidade_total;
          }
          const dest = t.destinos?.find((d: any) => d.pasture_destino_id === lot.pasture_id);
          if (dest) {
            runningCount -= dest.quantidade;
          }
          transferIdx++;
        } else {
          break;
        }
      }

      const countForDay = Math.max(0, runningCount);
      const lotCreatedAt = new Date(lot.created_at || '1970-01-01T00:00:00');
      if (dayEnd >= lotCreatedAt) {
        lotAnimalDays += countForDay;
      }
    }

    if (lotAnimalDays <= 0) return;
    
    const delKg = filteredRecords.filter(r => r.lot_id === lot.id)
                        .reduce((s, r) => s + r.amount_delivered_kg, 0);
    
    const delG = (delKg * 1000) / lotAnimalDays;
    const devP = ((delG - expG) / expG);
    
    const past = pastures.find(p => p.id === lot.pasture_id);
    const ret = retiros.find(r => r.id === past?.retiro_id);
    if (!ret) return;

    const numDays = Math.max(1, Math.ceil((endP.getTime() - (new Date(lot.created_at || '1970-01-01T00:00:00') > startP ? new Date(lot.created_at || '1970-01-01T00:00:00') : startP).getTime()) / (1000 * 60 * 60 * 24)));

    const row = devSheet.addRow({
      retiro: ret.name,
      pasture: past?.name || 'N/A',
      lot: lot.name,
      animals: Math.round(lotAnimalDays / numDays),
      days: numDays,
      exp_g: Math.round(expG),
      real_g: Math.round(delG),
      dev: devP,
      visual: devP
    });
    row.getCell('dev').numFmt = '0.0%';
    row.getCell('visual').numFmt = '0.0%';
  });

  if (devSheet.rowCount > 1) {
    devSheet.addConditionalFormatting({
      ref: `I2:I${devSheet.rowCount}`,
      rules: [{ 
        type: 'dataBar', 
        cfvo: [{ type: 'min' }, { type: 'max' }], 
        color: { argb: colorNeon } 
      } as any]
    });
  }

  // --- ABA: CONSUMO BOMBA ---
  const pumpSheet = workbook.addWorksheet('CONSUMO BOMBA', { views: [{ state: 'frozen', ySplit: 1 }] });
  pumpSheet.columns = [
    { header: 'RETIRO', key: 'retiro', width: 15 },
    { header: 'PASTO', key: 'pasture', width: 15 },
    { header: 'DATA ANTERIOR', key: 'dateAnt', width: 22 },
    { header: 'DATA ATUAL', key: 'dateAtual', width: 22 },
    { header: 'DIAS', key: 'days', width: 10 },
    { header: 'SALDO ANTERIOR (SC)', key: 'stockAfter', width: 20 },
    { header: 'SALDO ATUAL (SC)', key: 'stockBefore', width: 20 },
    { header: 'CONSUMO (SC)', key: 'consumption', width: 15 },
    { header: 'CONS. DIÁRIO (SC)', key: 'avgConsumption', width: 20 },
  ];
  pumpSheet.getRow(1).eachCell(c => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorDark } };
    c.font = { color: { argb: 'FFFFFFFF' }, bold: true };
  });

  // Agrupar por pasto (usando todos os registros para poder olhar para trás)
  const recordsByPasture = new Map<string, any[]>();
  records.forEach(r => {
    if (!r.has_reservoir) return;
    const pastureId = r.pastureInfo?.id;
    if (!pastureId) return;
    if (!recordsByPasture.has(pastureId)) recordsByPasture.set(pastureId, []);
    recordsByPasture.get(pastureId)!.push(r);
  });

  recordsByPasture.forEach((pastureRecords) => {
    // Ordenar por data
    pastureRecords.sort((a, b) => new Date(a.delivery_date).getTime() - new Date(b.delivery_date).getTime());

    for (let i = 0; i < pastureRecords.length - 1; i++) {
      const logA = pastureRecords[i];
      const logB = pastureRecords[i+1];

      const dateB = new Date(logB.delivery_date);
      
      // A auditoria ATUAL (logB) deve estar dentro do período selecionado
      if (dateB < startP || dateB > endP) continue;

      const dateA = new Date(logA.delivery_date);
      const diffTime = Math.abs(dateB.getTime() - dateA.getTime());
      const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
      
      const stockAfterA = (logA.reservoir_bags_before || 0) + (logA.reservoir_bags_added || 0);
      const stockBeforeB = (logB.reservoir_bags_before || 0);
      const consumption = stockAfterA - stockBeforeB;
      const avgConsumption = consumption / diffDays;

      pumpSheet.addRow({
        retiro: logB.retiroInfo?.name || 'N/A',
        pasture: logB.pastureInfo?.name || 'N/A',
        dateAnt: dateA.toLocaleString(),
        dateAtual: dateB.toLocaleString(),
        days: diffDays,
        stockAfter: stockAfterA,
        stockBefore: stockBeforeB,
        consumption: consumption,
        avgConsumption: avgConsumption.toFixed(2)
      });
    }
  });

  // --- ABAS POR RETIRO ---
  retiros.forEach(retiro => {
    const retRecords = filteredRecords.filter(r => r.retiroInfo?.id === retiro.id);
    if (retRecords.length === 0) return;

    const rs = workbook.addWorksheet(retiro.name.substring(0, 31).toUpperCase(), { views: [{ state: 'frozen', ySplit: 1 }] });
    rs.columns = [
      { header: 'DATA', key: 'date', width: 22 },
      { header: 'PASTO', key: 'pasture', width: 20 },
      { header: 'SACOS', key: 'bags', width: 12 },
      { header: 'QUAL. COCHO', key: 'qual', width: 15 },
      { header: 'USUÁRIO', key: 'user', width: 20 },
    ];
    rs.getRow(1).eachCell(c => {
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorNeon } };
      c.font = { color: { argb: 'FFFFFFFF' }, bold: true };
    });
    retRecords.forEach(r => {
      rs.addRow({
        date: new Date(r.delivery_date).toLocaleString(),
        pasture: r.pastureInfo?.name || 'N/A',
        bags: (r.cocho_bags_added || 0) + (r.reservoir_bags_added || 0),
        qual: r.cocho_quality === 'good' ? 'BOA' : 'RUIM',
        user: profiles.find(p => p.id === r.delivered_by)?.full_name || 'N/A'
      });
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  saveAs(new Blob([buffer]), `RELATORIO_MAXIMA_${farm?.name || 'SISTEMA'}_${startDate}.xlsx`);
};
