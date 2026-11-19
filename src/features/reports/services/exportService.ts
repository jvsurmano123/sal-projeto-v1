import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import type { DistributionLog, Retiro, Pasture, Lot, Supplement, Profile, Farm } from '../../../types';
import { comSaidaDoArquivamento } from '@/entities/lots/arquivamento';
import { diaLocal, lerDiaLocal } from '@/features/herd/utils/dataLocal';
import { sacosDaEntrega, totalKgEntregue } from '../utils/sacos';
import { pastosAtendidos as contarPastosAtendidos } from '../utils/pastos';

// ── Types ──

interface EnrichedRecord extends DistributionLog {
  lotInfo?: Lot;
  pastureInfo?: Pasture;
  retiroInfo?: Retiro;
}

interface AuditPDFData {
  records: EnrichedRecord[];
  filteredRecords: EnrichedRecord[];
  farm: Farm | null;
  profile: Profile | null;
  startDate: string;
  endDate: string;
  lots: Lot[];
  supplements: Supplement[];
  pastures: any[];
  retiros: Retiro[];
  totalKg: number;
  totalBags: number;
  pastosAtendidos: number;
  /** Retiro filtrado na tela ('all' ou ausente = todos). A meta só soma os lotes dele. */
  selectedRetiroId?: string;
}

interface DeviationsPDFData {
  records: EnrichedRecord[];
  lots: Lot[];
  supplements: Supplement[];
  pastures: any[];
  retiros: Retiro[];
  transfers: any[];
  farm: Farm | null;
  profile: Profile | null;
  startDate: string;
  endDate: string;
}

interface ExcelExportData {
  records: EnrichedRecord[];
  retiros: Retiro[];
  pastures: Pasture[];
  lots: Lot[];
  supplements: Supplement[];
  profiles: Profile[];
  farm: Farm | null;
  startDate: string;
  endDate: string;
  transfers: any[];
}

// ── Helpers ──

/** Caracteres que o Excel/ExcelJS não aceita em nome de aba. */
const CARACTERES_PROIBIDOS_ABA = /[\\/?*:[\]]/g;
const TAMANHO_MAX_ABA = 31;

/**
 * Nome de aba válido e único: sem / \ ? * : [ ], até 31 caracteres, sem
 * apóstrofo nas pontas e sem repetir (sem diferenciar maiúsculas) um nome já
 * usado. Registra o nome escolhido em `usados` (em minúsculas).
 */
export function nomeDeAbaUnico(nome: string, usados: Set<string>): string {
  let base = (nome || '')
    .replace(CARACTERES_PROIBIDOS_ABA, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '')
    .trim()
    .toUpperCase();
  if (!base) base = 'RETIRO';
  base = base.substring(0, TAMANHO_MAX_ABA).trim();

  let candidato = base;
  for (let n = 2; usados.has(candidato.toLowerCase()); n++) {
    const sufixo = ` (${n})`;
    candidato = base.substring(0, TAMANHO_MAX_ABA - sufixo.length).trim() + sufixo;
  }
  usados.add(candidato.toLowerCase());
  return candidato;
}

/** Lê AAAA-MM-DD como dia local (new Date('AAAA-MM-DD') é meia-noite UTC = dia anterior no Brasil). */
function dataDoDia(dia: string): Date {
  return lerDiaLocal(dia) ?? new Date(dia);
}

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

const generateChartImage = (data: { label: string; value: number }[], title: string): string => {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#f8fbf8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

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

    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    ctx.fillRect(x + 3, y + 3, barWidth, h);

    const gradient = ctx.createLinearGradient(x, y, x, y + h);
    gradient.addColorStop(0, '#76ab3d');
    gradient.addColorStop(1, '#5a8a2d');
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, barWidth, h);

    ctx.fillStyle = '#283b2f';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    const shortLabel = d.label.length > 10 ? d.label.substring(0, 8) + '...' : d.label;
    ctx.fillText(shortLabel, x + barWidth / 2, canvas.height - padding + 20);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Arial';
    if (h > 20) {
      ctx.fillText(Math.round(d.value).toString(), x + barWidth / 2, y + 15);
    } else {
      ctx.fillStyle = '#283b2f';
      ctx.fillText(Math.round(d.value).toString(), x + barWidth / 2, y - 5);
    }
  });

  ctx.strokeStyle = '#283b2f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padding, padding);
  ctx.lineTo(padding, canvas.height - padding);
  ctx.lineTo(canvas.width - padding, canvas.height - padding);
  ctx.stroke();

  return canvas.toDataURL('image/png');
};

// ── Audit PDF ──

async function generateAuditPDF(data: AuditPDFData): Promise<void> {
  const { filteredRecords, farm, profile, startDate, endDate, lots, supplements, pastures, totalKg, totalBags, pastosAtendidos, selectedRetiroId } = data;
  if (filteredRecords.length === 0) return;

  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const colorDark = [40, 59, 47];
  const colorNeon = [118, 171, 61];
  const colorBrown = [179, 128, 83];

  // HEADER
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, 45, 'F');

  try {
    const logoImg = new Image();
    logoImg.src = '/SUBLOGO PNG 2.png';
    await new Promise((resolve) => {
      logoImg.onload = resolve;
      logoImg.onerror = resolve;
    });
    if (logoImg.width > 0) {
      doc.addImage(logoImg, 'PNG', 15, 10, 25, 25);
    } else {
      doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.text('MÁXIMA', 15, 22);
    }
  } catch (e) {
    doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text('MÁXIMA', 15, 22);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('RELATÓRIO EXECUTIVO DE AUDITORIA', pageWidth - 80, 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('SUPLEMENTAÇÃO - PASTO', pageWidth - 80, 26);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Fazenda: ${farm?.name || profile?.farm_id || 'Fazenda Principal'}`, pageWidth - 80, 32);
  doc.text(`Gerado em: ${new Date().toLocaleString()}`, pageWidth - 80, 36);

  // ACCENT LINE
  doc.setFillColor(colorNeon[0], colorNeon[1], colorNeon[2]);
  doc.rect(0, 43, pageWidth, 2, 'F');

  // SUMMARY DASHBOARD
  doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
  doc.setFontSize(11);
  doc.text('RESUMO DO PERÍODO', 15, 60);

  const kpiWidth = (pageWidth - 40) / 3;
  const kpiColors = [colorDark, colorNeon, colorBrown];
  const kpiLabels = ['TOTAL DISTRIBUÍDO', 'SACOS ENTREGUES', 'PASTOS ATENDIDOS'];
  const kpiValues = [`${totalKg.toLocaleString()} KG`, `${totalBags} SC`, pastosAtendidos.toString()];

  kpiLabels.forEach((label, i) => {
    const x = 15 + (i * (kpiWidth + 5));
    doc.setFillColor(kpiColors[i][0], kpiColors[i][1], kpiColors[i][2]);
    doc.roundedRect(x, 65, kpiWidth, 22, 1, 1, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.text(label, x + 5, 72);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(kpiValues[i], x + 5, 82);
    doc.setFont('helvetica', 'normal');
  });

  // MAIN DATA TABLE
  const tableData = filteredRecords.map(r => {
    const cochoQualityLabel = r.cocho_quality === 'good' ? 'BOA' : r.cocho_quality === 'bad' ? 'RUIM' : 'N/A';
    const reservoirLabel = r.has_reservoir ? 'SIM' : 'NÃO';
    const reservoirInfo = r.has_reservoir
      ? `Antes: ${r.reservoir_bags_before || 0} | Adic: ${r.reservoir_bags_added || 0}`
      : '-';
    return [
      new Date(r.delivery_date).toLocaleString(),
      r.pastureInfo?.name || 'N/A',
      r.retiroInfo?.name || 'N/A',
      `${r.cocho_bags_added || 0} SC`,
      cochoQualityLabel,
      reservoirLabel,
      reservoirInfo
    ];
  });

  // CHARTS
  const startD = new Date(startDate + 'T00:00:00');
  const endD = new Date(endDate + 'T23:59:59');
  const numDays = Math.max(1, Math.ceil((endD.getTime() - startD.getTime()) / (1000 * 60 * 60 * 24)));

  // Meta só dos lotes do retiro filtrado (os entregues já vêm filtrados)
  const lotsDoFiltro = !selectedRetiroId || selectedRetiroId === 'all'
    ? lots
    : lots.filter(l => pastures.find((p) => p.id === l.pasture_id)?.retiro_id === selectedRetiroId);
  const totalExpectedDaily = lotsDoFiltro.reduce((acc, l) => {
    let weekly = l.weekly_consumption_kg;
    if (!weekly && l.supplement_id) {
      const supp = supplements.find(s => s.id === l.supplement_id);
      if (supp) weekly = (l.animal_count * supp.consumption_g_day * 7) / 1000;
    }
    return acc + ((weekly || 0) / 7);
  }, 0);
  const totalExpectedPeriod = totalExpectedDaily * numDays;

  const weeksData: { label: string; expected: number; delivered: number }[] = [];
  const currentDateObj = new Date(startD);
  let weekIndex = 0;

  while (currentDateObj <= endD) {
    const weekStart = new Date(currentDateObj);
    const weekEnd = new Date(currentDateObj);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    const actualWeekEnd = weekEnd > endD ? new Date(endD) : weekEnd;
    const daysInWeek = Math.max(1, Math.ceil((actualWeekEnd.getTime() - weekStart.getTime()) / (1000 * 60 * 60 * 24)));
    const expected = totalExpectedDaily * daysInWeek;
    const delivered = filteredRecords.filter(r => {
      const d = new Date(r.delivery_date);
      return d >= weekStart && d <= actualWeekEnd;
    }).reduce((acc, r) => acc + r.amount_delivered_kg, 0);

    weeksData.push({ label: `Semana ${weekIndex + 1}`, expected, delivered });
    currentDateObj.setDate(currentDateObj.getDate() + 7);
    weekIndex++;
  }

  const periodData = [{ label: `${numDays} dias`, expected: totalExpectedPeriod, delivered: totalKg }];

  const formatChartValue = (val: number) => val > 1000 ? (val / 1000).toFixed(1) + 'k' : Math.round(val).toString();

  const drawChart = (title: string, x: number, y: number, width: number, height: number, chartData: { label: string; expected: number; delivered: number }[]) => {
    const maxVal = Math.max(...chartData.map(d => Math.max(d.expected, d.delivered)), 1);
    doc.setFillColor(250, 250, 250);
    doc.roundedRect(x, y, width, height, 2, 2, 'F');
    doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text(title, x + 5, y + 10);

    doc.setFontSize(6);
    doc.setFillColor(200, 200, 200);
    doc.rect(x + width - 40, y + 13, 4, 4, 'F');
    doc.text('Meta', x + width - 34, y + 16);
    doc.setFillColor(colorNeon[0], colorNeon[1], colorNeon[2]);
    doc.rect(x + width - 22, y + 13, 4, 4, 'F');
    doc.text('Realizado', x + width - 16, y + 16);

    const chartX = x + 8;
    const chartY = y + 25;
    const chartW = width - 16;
    const chartH = height - 35;

    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.5);
    doc.line(chartX, chartY + chartH, chartX + chartW, chartY + chartH);

    const numBars = chartData.length;
    const barGroupW = chartW / numBars;
    const barW = Math.min((barGroupW * 0.7) / 2, 12);

    chartData.forEach((d, i) => {
      const groupCenter = chartX + (i * barGroupW) + (barGroupW / 2);
      const groupX = groupCenter - barW - 1;
      const hExp = (d.expected / maxVal) * chartH;
      const hDel = (d.delivered / maxVal) * chartH;

      doc.setFillColor(200, 200, 200);
      doc.rect(groupX, chartY + chartH - hExp, barW, hExp, 'F');
      doc.setFillColor(colorNeon[0], colorNeon[1], colorNeon[2]);
      doc.rect(groupX + barW + 2, chartY + chartH - hDel, barW, hDel, 'F');

      doc.setTextColor(100, 100, 100);
      doc.setFontSize(6);
      doc.text(d.label, groupCenter, chartY + chartH + 6, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(120, 120, 120);
      doc.text(formatChartValue(d.expected), groupX + barW / 2, chartY + chartH - hExp - 2, { align: 'center' });
      doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
      doc.text(formatChartValue(d.delivered), groupX + barW * 1.5 + 2, chartY + chartH - hDel - 2, { align: 'center' });
    });
  };

  const drawLineChart = (title: string, x: number, y: number, width: number, height: number, lineData: { label: string; value: number }[]) => {
    doc.setFillColor(250, 250, 250);
    doc.roundedRect(x, y, width, height, 2, 2, 'F');
    doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text(title, x + 5, y + 10);

    if (lineData.length === 0) {
      doc.setFontSize(7);
      doc.text('Sem dados', x + width / 2, y + height / 2, { align: 'center' });
      return;
    }

    const chartX = x + 15;
    const chartY = y + 25;
    const chartW = width - 30;
    const chartH = height - 40;
    const maxVal = Math.max(...lineData.map(d => d.value), 1);

    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.5);
    doc.line(chartX, chartY + chartH, chartX + chartW, chartY + chartH);

    const xStep = lineData.length > 1 ? chartW / (lineData.length - 1) : chartW / 2;
    let prevX = -1;
    let prevY = -1;

    doc.setDrawColor(colorNeon[0], colorNeon[1], colorNeon[2]);
    doc.setLineWidth(1.5);

    lineData.forEach((d, i) => {
      const px = lineData.length > 1 ? chartX + (i * xStep) : chartX + xStep;
      const py = chartY + chartH - ((d.value / maxVal) * chartH);
      if (prevX !== -1) doc.line(prevX, prevY, px, py);
      prevX = px;
      prevY = py;
    });

    lineData.forEach((d, i) => {
      const px = lineData.length > 1 ? chartX + (i * xStep) : chartX + xStep;
      const py = chartY + chartH - ((d.value / maxVal) * chartH);

      doc.setFillColor(colorDark[0], colorDark[1], colorDark[2]);
      doc.circle(px, py, 1.5, 'F');

      doc.setTextColor(100, 100, 100);
      doc.setFontSize(6);
      const shortLabel = d.label.length > 10 ? d.label.substring(0, 8) + '...' : d.label;
      doc.text(shortLabel, px, chartY + chartH + 8, { align: 'center' });

      doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
      doc.setFontSize(6);
      doc.setFont('helvetica', 'bold');
      doc.text(d.value.toString(), px, py - 4, { align: 'center' });
      doc.setFont('helvetica', 'normal');
    });
  };

  const chartY = 92;
  const chartHeight = 50;
  const chartWidth = (pageWidth - 35) / 2;

  drawChart('PERÍODO COMPLETO (KG)', 15, chartY, chartWidth, chartHeight, periodData);
  drawChart('DISTRIBUIÇÃO POR SEMANAS (KG)', 20 + chartWidth, chartY, chartWidth, chartHeight, weeksData);

  // Line Chart for Retiros
  const retiroFreqMap = new Map<string, { name: string; count: number }>();
  filteredRecords.forEach(r => {
    if (r.retiroInfo) {
      const key = r.retiroInfo.id;
      if (!retiroFreqMap.has(key)) retiroFreqMap.set(key, { name: r.retiroInfo.name, count: 0 });
      retiroFreqMap.get(key)!.count += 1;
    }
  });
  const retiroLineData = Array.from(retiroFreqMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
    .map(item => ({ label: item.name, value: item.count }));

  const chartY2 = chartY + chartHeight + 6;
  const chartHeight2 = 45;
  drawLineChart('FREQUÊNCIA DE DISTRIBUIÇÃO POR RETIRO (QTD)', 15, chartY2, pageWidth - 30, chartHeight2, retiroLineData);

  autoTable(doc, {
    startY: chartY2 + chartHeight2 + 8,
    head: [['Data/Hora', 'Pasto', 'Retiro', 'Cocho (SC)', 'Qual.', 'Reserv.', 'Reservatório (SC)']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: colorDark as any, textColor: [255, 255, 255], fontSize: 7, fontStyle: 'bold', halign: 'center' },
    styles: { fontSize: 6, cellPadding: 2, halign: 'center' },
    columnStyles: { 0: { halign: 'left' }, 1: { fontStyle: 'bold' } },
    alternateRowStyles: { fillColor: [250, 251, 248] }
  });

  // DETAILED RECORDS
  doc.addPage();
  doc.setFillColor(colorDark[0], colorDark[1], colorDark[2]);
  doc.rect(0, 0, pageWidth, 20, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('DETALHAMENTO DOS ABASTECIMENTOS', 15, 13);

  let currentY = 30;
  for (const record of filteredRecords) {
    if (currentY > 230) { doc.addPage(); currentY = 20; }

    doc.setFillColor(248, 248, 248);
    doc.rect(15, currentY, pageWidth - 30, 8, 'F');
    doc.setFillColor(colorNeon[0], colorNeon[1], colorNeon[2]);
    doc.rect(15, currentY, 2, 8, 'F');

    doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    const recordDate = new Date(record.delivery_date);
    doc.text(`PASTO: ${record.pastureInfo?.name || 'N/A'} | DATA: ${recordDate.toLocaleDateString()} ${recordDate.toLocaleTimeString()}`, 20, currentY + 5.5);
    currentY += 14;

    const cochoQualityLabel = record.cocho_quality === 'good' ? 'BOA' : record.cocho_quality === 'bad' ? 'RUIM' : 'N/A';
    const cochoQualityColor = record.cocho_quality === 'good' ? colorNeon : record.cocho_quality === 'bad' ? colorBrown : [150, 150, 150];

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    doc.text('Qualidade do Cocho:', 20, currentY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(cochoQualityColor[0], cochoQualityColor[1], cochoQualityColor[2]);
    doc.text(cochoQualityLabel, 70, currentY);
    currentY += 6;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    doc.text('Sacos no Cocho:', 20, currentY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
    doc.text(`${record.cocho_bags_added || 0} sacos`, 70, currentY);
    currentY += 6;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    doc.text('Tem Reservatório:', 20, currentY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
    doc.text(record.has_reservoir ? 'SIM' : 'NÃO', 70, currentY);
    currentY += 6;

    if (record.has_reservoir) {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80, 80, 80);
      doc.text('Reservatório (antes):', 20, currentY);
      doc.setFont('helvetica', 'bold');
      doc.text(`${record.reservoir_bags_before || 0} sacos`, 75, currentY);
      currentY += 6;

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80, 80, 80);
      doc.text('Reservatório (adicionado):', 20, currentY);
      doc.setFont('helvetica', 'bold');
      doc.text(`${record.reservoir_bags_added || 0} sacos`, 85, currentY);
      currentY += 6;
    }

    if (record.latitude && record.longitude) {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80, 80, 80);
      doc.text(`GPS: ${record.latitude.toFixed(5)}, ${record.longitude.toFixed(5)}`, 20, currentY);
      currentY += 6;

      try {
        const mapUrl = `https://static-maps.yandex.ru/1.x/?lang=pt_BR&ll=${record.longitude},${record.latitude}&z=15&l=sat,skl&size=300,200&pt=${record.longitude},${record.latitude},pm2rdm`;
        const mapImg = new Image();
        mapImg.crossOrigin = 'Anonymous';
        mapImg.src = mapUrl;
        await new Promise((resolve) => { mapImg.onload = resolve; mapImg.onerror = resolve; });
        if (mapImg.width > 0) {
          if (currentY + 60 > 280) { doc.addPage(); currentY = 20; }
          doc.addImage(mapImg, 'JPEG', 20, currentY, 90, 60);
          currentY += 65;
        }
      } catch (e) {
        console.warn('Erro ao carregar mapa:', e);
      }
    }
    currentY += 8;
  }

  // FOOTER
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.text(`MÁXIMA AGRONEGÓCIOS - Sistema Agro-Inteligência | Página ${i} de ${totalPages}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
  }

  doc.save(`relatorio_maxima_${startDate}_${endDate}.pdf`);
}

// ── Deviations PDF ──

async function generateDeviationsPDF(data: DeviationsPDFData): Promise<void> {
  const { records, lots, supplements, pastures, retiros, transfers, farm, profile, startDate, endDate } = data;

  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const colorDark = [40, 59, 47];
  const colorNeon = [118, 171, 61];

  const startPeriod = new Date(startDate + 'T00:00:00');
  const endPeriod = new Date(endDate + 'T23:59:59');

  const deviationsData = lots.map(lot => {
    let expectedGcabDay = 0;
    if (lot.supplement_id) {
      const supp = supplements.find(s => s.id === lot.supplement_id);
      if (supp) expectedGcabDay = supp.consumption_g_day;
    } else if (lot.weekly_consumption_kg) {
      expectedGcabDay = ((lot.weekly_consumption_kg / 7) * 1000) / (lot.animal_count || 1);
    }
    if (!expectedGcabDay) return null;

    const daysList: Date[] = [];
    const tempDate = new Date(startPeriod);
    while (tempDate <= endPeriod) { daysList.push(new Date(tempDate)); tempDate.setDate(tempDate.getDate() + 1); }

    const transferenciasDoPasto = (transfers || [])
      .filter((t: any) => t.pasture_origem_id === lot.pasture_id || (t.destinos && t.destinos.some((d: any) => d.pasture_destino_id === lot.pasture_id)))
      .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    // Lote arquivado: os animais zerados contam até a data do arquivamento
    const lotTransfers = comSaidaDoArquivamento(lot, transferenciasDoPasto);

    let runningCount = lot.animal_count || 0;
    let lotAnimalDays = 0;
    let expectedTotalKg = 0;
    let transferIdx = 0;

    for (let i = daysList.length - 1; i >= 0; i--) {
      const day = daysList[i];
      const dayStr = diaLocal(day);
      const dayStart = new Date(dayStr + 'T00:00:00');
      const dayEnd = new Date(dayStr + 'T23:59:59');

      while (transferIdx < lotTransfers.length) {
        const t = lotTransfers[transferIdx];
        const transferDate = new Date(t.created_at);
        if (transferDate >= dayStart) {
          if (t.pasture_origem_id === lot.pasture_id) runningCount += t.quantidade_total;
          const dest = t.destinos?.find((d: any) => d.pasture_destino_id === lot.pasture_id);
          if (dest) runningCount -= dest.quantidade;
          transferIdx++;
        } else break;
      }

      const countForDay = Math.max(0, runningCount);
      const lotCreatedAt = new Date(lot.created_at || '1970-01-01T00:00:00');
      if (dayEnd >= lotCreatedAt) {
        lotAnimalDays += countForDay;
        expectedTotalKg += (countForDay * expectedGcabDay) / 1000;
      }
    }

    if (lotAnimalDays <= 0) return null;

    const deliveredKg = records.filter(r => {
      if (r.lot_id !== lot.id) return false;
      const d = new Date(r.delivery_date);
      return d >= startPeriod && d <= endPeriod;
    }).reduce((sum, r) => sum + r.amount_delivered_kg, 0);

    const deliveredGcabDay = (deliveredKg * 1000) / lotAnimalDays;
    const deviationPercent = expectedGcabDay > 0 ? ((deliveredGcabDay - expectedGcabDay) / expectedGcabDay) * 100 : 0;

    const pasture = pastures.find((p: any) => p.id === lot.pasture_id);
    const retiro = retiros.find(r => r.id === pasture?.retiro_id);
    if (!retiro) return null;

    const numDays = Math.max(1, Math.ceil((endPeriod.getTime() - (new Date(lot.created_at || '1970-01-01T00:00:00') > startPeriod ? new Date(lot.created_at || '1970-01-01T00:00:00') : startPeriod).getTime()) / (1000 * 60 * 60 * 24)));

    return {
      retiroName: retiro.name, pastureName: pasture?.name || 'N/A', lotName: lot.name,
      animalCount: lot.animal_count, daysInPeriod: numDays, lotAnimalDays,
      expectedGcabDay, deliveredGcabDay, expectedTotalKg, deliveredKg, deviationPercent
    };
  }).filter(Boolean) as any[];

  deviationsData.sort((a, b) => a.retiroName.localeCompare(b.retiroName) || a.pastureName.localeCompare(b.pastureName));

  // HEADER
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, 45, 'F');

  try {
    const logoImg = new Image();
    logoImg.src = '/SUBLOGO PNG 2.png';
    await new Promise((resolve) => { logoImg.onload = resolve; logoImg.onerror = resolve; });
    if (logoImg.width > 0) doc.addImage(logoImg, 'PNG', 15, 10, 25, 25);
    else {
      doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.text('MÁXIMA', 15, 22);
    }
  } catch (e) { /* ignore */ }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('RELATÓRIO DE DESVIOS', pageWidth - 80, 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('CONSUMO ESPERADO vs REAL', pageWidth - 80, 26);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Fazenda: ${farm?.name || profile?.farm_id || 'Fazenda Principal'}`, pageWidth - 80, 32);
  doc.text(`Período: ${new Date(startPeriod).toLocaleDateString()} a ${new Date(endPeriod).toLocaleDateString()}`, pageWidth - 80, 36);
  doc.text(`Gerado em: ${new Date().toLocaleString()}`, pageWidth - 80, 40);

  doc.setFillColor(colorNeon[0], colorNeon[1], colorNeon[2]);
  doc.rect(0, 45, pageWidth, 2, 'F');

  // GLOBAL AVERAGES
  let sumExpectedKg = 0, sumDeliveredKg = 0, sumAnimalDays = 0;
  deviationsData.forEach(d => { sumExpectedKg += d.expectedTotalKg; sumDeliveredKg += d.deliveredKg; sumAnimalDays += d.lotAnimalDays; });

  const globalAvgExpected = sumAnimalDays > 0 ? (sumExpectedKg * 1000) / sumAnimalDays : 0;
  const globalAvgDelivered = sumAnimalDays > 0 ? (sumDeliveredKg * 1000) / sumAnimalDays : 0;
  const globalDeviation = globalAvgExpected > 0 ? ((globalAvgDelivered - globalAvgExpected) / globalAvgExpected) * 100 : 0;

  doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('MÉDIA GERAL DA FAZENDA', 15, 54);

  const kpiWidth2 = (pageWidth - 40) / 3;
  const kpiLabels2 = ['ESPERADO (g/cab/dia)', 'REALIZADO (g/cab/dia)', 'DESVIO GERAL'];
  const kpiValues2 = [`${Math.round(globalAvgExpected)}g`, `${Math.round(globalAvgDelivered)}g`, `${globalDeviation > 0 ? '+' : ''}${globalDeviation.toFixed(1)}%`];
  const kpiColors2 = [[200, 200, 200], colorNeon, globalDeviation > 10 ? [180, 50, 50] : globalDeviation < -10 ? [180, 100, 20] : [50, 150, 50]];

  kpiLabels2.forEach((label, i) => {
    const x = 15 + (i * (kpiWidth2 + 5));
    doc.setFillColor(kpiColors2[i][0] as any, kpiColors2[i][1] as any, kpiColors2[i][2] as any);
    doc.roundedRect(x, 57, kpiWidth2, 16, 1, 1, 'F');
    doc.setTextColor(i === 0 ? 80 : 255, i === 0 ? 80 : 255, i === 0 ? 80 : 255);
    doc.setFontSize(6);
    doc.text(label, x + 5, 63);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text(kpiValues2[i], x + 5, 70);
    doc.setFont('helvetica', 'normal');
  });

  // CHART: Averages by Retiro
  const retiroAggregates = new Map<string, { expectedTotalKg: number; deliveredKg: number; lotAnimalDays: number }>();
  deviationsData.forEach(d => {
    if (!retiroAggregates.has(d.retiroName)) retiroAggregates.set(d.retiroName, { expectedTotalKg: 0, deliveredKg: 0, lotAnimalDays: 0 });
    const agg = retiroAggregates.get(d.retiroName)!;
    agg.expectedTotalKg += d.expectedTotalKg;
    agg.deliveredKg += d.deliveredKg;
    agg.lotAnimalDays += d.lotAnimalDays;
  });

  const retiroChartData = Array.from(retiroAggregates.entries()).map(([name, agg]) => ({
    label: name.length > 10 ? name.substring(0, 8) + '...' : name,
    expected: agg.lotAnimalDays > 0 ? (agg.expectedTotalKg * 1000) / agg.lotAnimalDays : 0,
    delivered: agg.lotAnimalDays > 0 ? (agg.deliveredKg * 1000) / agg.lotAnimalDays : 0
  }));

  const formatChartValue = (val: number) => Math.round(val).toString();

  const drawDevChart = (title: string, x: number, y: number, width: number, height: number, chartData: { label: string; expected: number; delivered: number }[]) => {
    const maxVal = Math.max(...chartData.map(d => Math.max(d.expected, d.delivered)), 1);
    doc.setFillColor(250, 250, 250);
    doc.roundedRect(x, y, width, height, 2, 2, 'F');
    doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text(title, x + 5, y + 10);

    if (chartData.length === 0) {
      doc.setFontSize(7);
      doc.text('Sem dados', x + width / 2, y + height / 2, { align: 'center' });
      return;
    }

    doc.setFontSize(6);
    doc.setFillColor(200, 200, 200);
    doc.rect(x + width - 40, y + 13, 4, 4, 'F');
    doc.text('Esp.', x + width - 34, y + 16);
    doc.setFillColor(colorNeon[0], colorNeon[1], colorNeon[2]);
    doc.rect(x + width - 22, y + 13, 4, 4, 'F');
    doc.text('Real.', x + width - 16, y + 16);

    const chartX = x + 8;
    const chartY = y + 25;
    const chartW = width - 16;
    const chartH = height - 35;

    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.5);
    doc.line(chartX, chartY + chartH, chartX + chartW, chartY + chartH);

    const numBars = chartData.length;
    const barGroupW = chartW / numBars;
    const barW = Math.min((barGroupW * 0.7) / 2, 12);

    chartData.forEach((d, i) => {
      const groupCenter = chartX + (i * barGroupW) + (barGroupW / 2);
      const groupX = groupCenter - barW - 1;
      const hExp = (d.expected / maxVal) * chartH;
      const hDel = (d.delivered / maxVal) * chartH;

      doc.setFillColor(200, 200, 200);
      doc.rect(groupX, chartY + chartH - hExp, barW, hExp, 'F');
      doc.setFillColor(colorNeon[0], colorNeon[1], colorNeon[2]);
      doc.rect(groupX + barW + 2, chartY + chartH - hDel, barW, hDel, 'F');

      doc.setTextColor(100, 100, 100);
      doc.setFontSize(6);
      doc.text(d.label, groupCenter, chartY + chartH + 6, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(120, 120, 120);
      doc.text(formatChartValue(d.expected), groupX + barW / 2, chartY + chartH - hExp - 2, { align: 'center' });
      doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
      doc.text(formatChartValue(d.delivered), groupX + barW * 1.5 + 2, chartY + chartH - hDel - 2, { align: 'center' });
    });
  };

  drawDevChart('MÉDIA ESPERADA VS REALIZADA (g/cab/dia) POR RETIRO', 15, 78, pageWidth - 30, 45, retiroChartData);

  // TABLE
  const tableData = deviationsData.map(d => [
    d.retiroName, d.pastureName, d.lotName,
    Math.round(d.lotAnimalDays / d.daysInPeriod).toString(),
    d.daysInPeriod.toString(),
    Math.round(d.expectedGcabDay).toString() + 'g',
    Math.round(d.deliveredGcabDay).toString() + 'g',
    d.deviationPercent > 0 ? `+${d.deviationPercent.toFixed(1)}%` : `${d.deviationPercent.toFixed(1)}%`
  ]);

  autoTable(doc, {
    startY: 128,
    head: [['Retiro', 'Pasto', 'Lote', 'Cab', 'Dias', 'Esp. (g/cab/d)', 'Real. (g/cab/d)', 'Desvio (%)']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: colorDark as any, textColor: [255, 255, 255], fontSize: 8, fontStyle: 'bold', halign: 'center' },
    styles: { fontSize: 7, cellPadding: 3, halign: 'center' },
    columnStyles: { 0: { halign: 'left' }, 1: { halign: 'left' }, 2: { halign: 'left', fontStyle: 'bold' } },
    didParseCell: function (data: any) {
      if (data.section === 'body' && data.column.index === 7) {
        const val = parseFloat(data.cell.raw.replace('%', '').replace('+', ''));
        if (val > 10) { data.cell.styles.textColor = [180, 50, 50] as any; data.cell.styles.fontStyle = 'bold'; }
        else if (val < -10) { data.cell.styles.textColor = [180, 100, 20] as any; data.cell.styles.fontStyle = 'bold'; }
        else { data.cell.styles.textColor = [50, 150, 50] as any; }
      }
    }
  });

  // FOOTER
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.text(`MÁXIMA AGRONEGÓCIOS - Sistema Agro-Inteligência | Página ${i} de ${totalPages}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
  }

  doc.save(`desvios_consumo_${startDate}_${endDate}.pdf`);
}

// ── Excel Export ──

async function exportToExcel(data: ExcelExportData): Promise<void> {
  const { records, retiros, pastures, lots, supplements, profiles, farm, startDate, endDate, transfers } = data;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Máxima Agronegócios';
  // Nomes de aba já usados (minúsculas): as abas por retiro não podem repetir nenhum
  const abasUsadas = new Set(['resumo executivo', 'logística', 'desvios', 'consumo bomba']);

  const colorDark = 'FF283B2F';
  const colorNeon = 'FF76AB3D';
  const colorBrown = 'FFB38053';
  const colorGray = 'FFDDE2DD';
  const bagWeight = farm?.bag_weight_kg || 30;

  // ABA 1: DASHBOARD
  const dashSheet = workbook.addWorksheet('RESUMO EXECUTIVO', { views: [{ showGridLines: false }] });

  const logoBuffer = await getImageAsBuffer('/SUBLOGO PNG 2.png');
  if (logoBuffer) {
    const logoId = workbook.addImage({ buffer: logoBuffer, extension: 'png' });
    dashSheet.addImage(logoId, { tl: { col: 1, row: 1 }, ext: { width: 120, height: 120 } });
  }

  dashSheet.getCell('D3').value = 'RELATÓRIO DE SUPLEMENTAÇÃO';
  dashSheet.getCell('D3').font = { size: 24, bold: true, color: { argb: colorDark } };
  dashSheet.getCell('D4').value = `Fazenda: ${farm?.name || 'N/A'} | Período: ${dataDoDia(startDate).toLocaleDateString('pt-BR')} a ${dataDoDia(endDate).toLocaleDateString('pt-BR')}`;
  dashSheet.getCell('D4').font = { size: 12, italic: true, color: { argb: 'FF666666' } };

  const startP = new Date(startDate + 'T00:00:00');
  const endP = new Date(endDate + 'T23:59:59');

  const filteredRecords = records.filter(r => {
    const d = new Date(r.delivery_date);
    return d >= startP && d <= endP;
  });

  const totalBags = filteredRecords.reduce((acc, curr) => acc + sacosDaEntrega(curr, bagWeight), 0);
  // Kg GRAVADOS em cada entrega (não sacos × peso atual do saco)
  const totalKg = totalKgEntregue(filteredRecords);
  const pastosAtendidos = contarPastosAtendidos(filteredRecords);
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
    valCell.border = { top: { style: 'thin', color: { argb: colorGray } }, left: { style: 'thin', color: { argb: colorGray } }, bottom: { style: 'medium', color: { argb: color } }, right: { style: 'thin', color: { argb: colorGray } } };
  };

  drawKPICard(2, 'TOTAL SACOS', `${totalBags} SC`, colorNeon);
  drawKPICard(4, 'CARGA TOTAL', `${totalKg.toLocaleString()} KG`, colorDark);
  drawKPICard(6, 'PASTOS ATENDIDOS', `${pastosAtendidos}`, colorBrown);
  drawKPICard(8, 'AUDITORIAS', `${totalAudits}`, 'FF444444');

  const retiroAgg = new Map<string, number>();
  filteredRecords.forEach(r => {
    const name = r.retiroInfo?.name || 'N/A';
    const amount = sacosDaEntrega(r, bagWeight);
    retiroAgg.set(name, (retiroAgg.get(name) || 0) + amount);
  });

  const chartData = Array.from(retiroAgg.entries()).map(([label, value]) => ({ label, value }));
  if (chartData.length > 0) {
    const chartBase64 = generateChartImage(chartData, 'DISTRIBUIÇÃO POR RETIRO (SACOS)');
    const chartId = workbook.addImage({ base64: chartBase64, extension: 'png' });
    dashSheet.addImage(chartId, { tl: { col: 1, row: 12 }, ext: { width: 500, height: 300 } });
  }

  // ABA: LOGÍSTICA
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
  logSheet.getRow(1).eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorDark } }; c.font = { color: { argb: 'FFFFFFFF' }, bold: true }; });
  filteredRecords.forEach(r => {
    const tb = sacosDaEntrega(r, bagWeight);
    logSheet.addRow({ date: new Date(r.delivery_date).toLocaleString(), retiro: r.retiroInfo?.name || 'N/A', pasture: r.pastureInfo?.name || 'N/A', cocho: r.cocho_bags_added || 0, res: r.reservoir_bags_added || 0, total: tb, kg: Number(r.amount_delivered_kg) || 0, user: profiles.find(p => p.id === r.delivered_by)?.full_name || 'N/A' });
  });

  // ABA: DESVIOS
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
  devSheet.getRow(1).eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorDark } }; c.font = { color: { argb: 'FFFFFFFF' }, bold: true }; });

  lots.forEach(lot => {
    let expG = 0;
    if (lot.supplement_id) expG = supplements.find(s => s.id === lot.supplement_id)?.consumption_g_day || 0;
    else if (lot.weekly_consumption_kg) expG = ((lot.weekly_consumption_kg / 7) * 1000) / (lot.animal_count || 1);
    if (!expG) return;

    const daysList: Date[] = [];
    const tempDate = new Date(startP);
    while (tempDate <= endP) { daysList.push(new Date(tempDate)); tempDate.setDate(tempDate.getDate() + 1); }

    const transferenciasDoPasto = (transfers || [])
      .filter((t: any) => t.pasture_origem_id === lot.pasture_id || (t.destinos && t.destinos.some((d: any) => d.pasture_destino_id === lot.pasture_id)))
      .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    // Lote arquivado: os animais zerados contam até a data do arquivamento
    const lotTransfers = comSaidaDoArquivamento(lot, transferenciasDoPasto);

    let runningCount = lot.animal_count || 0;
    let lotAnimalDays = 0;
    let transferIdx = 0;

    for (let i = daysList.length - 1; i >= 0; i--) {
      const day = daysList[i];
      const dayStr = diaLocal(day);
      const dayStart = new Date(dayStr + 'T00:00:00');
      const dayEnd = new Date(dayStr + 'T23:59:59');

      while (transferIdx < lotTransfers.length) {
        const t = lotTransfers[transferIdx];
        const transferDate = new Date(t.created_at);
        if (transferDate >= dayStart) {
          if (t.pasture_origem_id === lot.pasture_id) runningCount += t.quantidade_total;
          const dest = t.destinos?.find((d: any) => d.pasture_destino_id === lot.pasture_id);
          if (dest) runningCount -= dest.quantidade;
          transferIdx++;
        } else break;
      }

      const countForDay = Math.max(0, runningCount);
      const lotCreatedAt = new Date(lot.created_at || '1970-01-01T00:00:00');
      if (dayEnd >= lotCreatedAt) lotAnimalDays += countForDay;
    }

    if (lotAnimalDays <= 0) return;

    const delKg = filteredRecords.filter(r => r.lot_id === lot.id).reduce((s, r) => s + r.amount_delivered_kg, 0);
    const delG = (delKg * 1000) / lotAnimalDays;
    const devP = ((delG - expG) / expG);

    const past = pastures.find(p => p.id === lot.pasture_id);
    const ret = retiros.find(r => r.id === past?.retiro_id);
    if (!ret) return;

    const numDays = Math.max(1, Math.ceil((endP.getTime() - (new Date(lot.created_at || '1970-01-01T00:00:00') > startP ? new Date(lot.created_at || '1970-01-01T00:00:00') : startP).getTime()) / (1000 * 60 * 60 * 24)));

    const row = devSheet.addRow({ retiro: ret.name, pasture: past?.name || 'N/A', lot: lot.name, animals: Math.round(lotAnimalDays / numDays), days: numDays, exp_g: Math.round(expG), real_g: Math.round(delG), dev: devP, visual: devP });
    row.getCell('dev').numFmt = '0.0%';
    row.getCell('visual').numFmt = '0.0%';
  });

  if (devSheet.rowCount > 1) {
    devSheet.addConditionalFormatting({ ref: `I2:I${devSheet.rowCount}`, rules: [{ type: 'dataBar', cfvo: [{ type: 'min' }, { type: 'max' }], color: { argb: colorNeon } } as any] });
  }

  // ABA: CONSUMO BOMBA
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
  pumpSheet.getRow(1).eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorDark } }; c.font = { color: { argb: 'FFFFFFFF' }, bold: true }; });

  const recordsByPasture = new Map<string, any[]>();
  records.forEach(r => {
    if (!r.has_reservoir) return;
    const pastureId = r.pastureInfo?.id;
    if (!pastureId) return;
    if (!recordsByPasture.has(pastureId)) recordsByPasture.set(pastureId, []);
    recordsByPasture.get(pastureId)!.push(r);
  });

  recordsByPasture.forEach((pastureRecords) => {
    pastureRecords.sort((a, b) => new Date(a.delivery_date).getTime() - new Date(b.delivery_date).getTime());
    for (let i = 0; i < pastureRecords.length - 1; i++) {
      const logA = pastureRecords[i];
      const logB = pastureRecords[i + 1];
      const dateB = new Date(logB.delivery_date);
      if (dateB < startP || dateB > endP) continue;
      const dateA = new Date(logA.delivery_date);
      const diffTime = Math.abs(dateB.getTime() - dateA.getTime());
      const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
      const stockAfterA = (logA.reservoir_bags_before || 0) + (logA.reservoir_bags_added || 0);
      const stockBeforeB = (logB.reservoir_bags_before || 0);
      const consumption = stockAfterA - stockBeforeB;
      const avgConsumption = consumption / diffDays;
      pumpSheet.addRow({ retiro: logB.retiroInfo?.name || 'N/A', pasture: logB.pastureInfo?.name || 'N/A', dateAnt: dateA.toLocaleString(), dateAtual: dateB.toLocaleString(), days: diffDays, stockAfter: stockAfterA, stockBefore: stockBeforeB, consumption, avgConsumption: avgConsumption.toFixed(2) });
    }
  });

  // ABAS POR RETIRO
  retiros.forEach(retiro => {
    const retRecords = filteredRecords.filter(r => r.retiroInfo?.id === retiro.id);
    if (retRecords.length === 0) return;
    const rs = workbook.addWorksheet(nomeDeAbaUnico(retiro.name, abasUsadas), { views: [{ state: 'frozen', ySplit: 1 }] });
    rs.columns = [
      { header: 'DATA', key: 'date', width: 22 },
      { header: 'PASTO', key: 'pasture', width: 20 },
      { header: 'SACOS', key: 'bags', width: 12 },
      { header: 'QUAL. COCHO', key: 'qual', width: 15 },
      { header: 'USUÁRIO', key: 'user', width: 20 },
    ];
    rs.getRow(1).eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorNeon } }; c.font = { color: { argb: 'FFFFFFFF' }, bold: true }; });
    retRecords.forEach(r => {
      rs.addRow({ date: new Date(r.delivery_date).toLocaleString(), pasture: r.pastureInfo?.name || 'N/A', bags: sacosDaEntrega(r, bagWeight), qual: r.cocho_quality === 'good' ? 'BOA' : 'RUIM', user: profiles.find(p => p.id === r.delivered_by)?.full_name || 'N/A' });
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  saveAs(new Blob([buffer]), `RELATORIO_MAXIMA_${farm?.name || 'SISTEMA'}_${startDate}.xlsx`);
}

// ── Export Service Object ──

export const exportService = {
  generateAuditPDF,
  generateDeviationsPDF,
  exportToExcel,
};
