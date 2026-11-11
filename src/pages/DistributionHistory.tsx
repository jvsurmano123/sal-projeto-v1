import React, { useState, useMemo } from 'react';
import { useOfflineData } from '../hooks/useOfflineData';
import { usePullToRefresh } from '../hooks/usePullToRefresh';
import type { DistributionLog, Profile, Lot, Pasture, Retiro, Supplement } from '../types';
import { MapPin, Package, AlertCircle, CheckCircle2, Trash2, Calendar, Filter, ChevronRight, BarChart3, FileText, Activity, CloudOff, RefreshCw, Warehouse, MessageSquare } from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toast } from 'sonner';
import { supabase } from '../lib/supabase';
import { exportToExcel } from '../utils/excelExport';
import { Table } from 'lucide-react';
import { comSaidaDoArquivamento } from '@/entities/lots/arquivamento';

interface HistoryProps {
  profile: Profile | null;
}

interface FarmConfig {
  name: string;
  bag_weight_kg: number;
}

const DistributionHistory: React.FC<HistoryProps> = ({ profile }) => {
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Chave de contexto para particionamento de cache offline
  const contextKey = profile?.role === 'foreman' 
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}` 
    : (profile?.role || 'guest');

  // Data Hooks
  const { data: distributions, loading: distLoading, isStale: distStale, refresh: refreshDistributions } = useOfflineData<DistributionLog>({
    key: `history-dists-${profile?.farm_id}_${contextKey}`,
    tableName: 'distributions',
    filter: (q) => q.order('delivery_date', { ascending: false }),
    dependencies: [profile?.farm_id, contextKey]
  });

  const { data: lots, loading: lotsLoading } = useOfflineData<Lot>({
    key: `history-lots-${profile?.farm_id}_${contextKey}`,
    tableName: 'lots',
    filter: (q) => q.eq('farm_id', profile?.farm_id),
    dependencies: [profile?.farm_id, contextKey]
  });

  const { data: supplements, loading: supplementsLoading } = useOfflineData<Supplement>({
    key: `history-supplements-${profile?.farm_id}_${contextKey}`,
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', profile?.farm_id),
    dependencies: [profile?.farm_id, contextKey]
  });

  const { data: pastures, loading: pasturesLoading } = useOfflineData<any>({
    key: `history-pastures-${profile?.farm_id}_${contextKey}`,
    tableName: 'pastures',
    select: '*, retiros!inner(*)',
    filter: (q) => {
      let query = q.select('*, retiros!inner(*)').eq('retiros.farm_id', profile?.farm_id);
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('retiro_id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey]
  });

  const { data: retiros, loading: retirosLoading } = useOfflineData<Retiro>({
    key: `history-retiros-${profile?.farm_id}_${contextKey}`,
    tableName: 'retiros',
    filter: (q) => {
      let query = q.eq('farm_id', profile?.farm_id);
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey]
  });

  const { data: farms, loading: farmLoading } = useOfflineData<FarmConfig>({
    key: `history-farm-${profile?.farm_id}`,
    tableName: 'farms',
    select: 'name, bag_weight_kg',
    filter: (q) => q.eq('id', profile?.farm_id),
    dependencies: [profile?.farm_id]
  });

  const { data: profiles, loading: profilesLoading } = useOfflineData<Profile>({
    key: `history-profiles-${profile?.farm_id}`,
    tableName: 'profiles',
    filter: (q) => q.eq('farm_id', profile?.farm_id),
    dependencies: [profile?.farm_id]
  });

  const { data: transfers, loading: transfersLoading } = useOfflineData<any>({
    key: `history-transfers-${profile?.farm_id}_${contextKey}`,
    tableName: 'transferencias',
    filter: (q) => q.eq('farm_id', profile?.farm_id).eq('status', 'concluida'),
    dependencies: [profile?.farm_id, contextKey]
  });

  const farm = farms[0] || null;
  const loading = distLoading || lotsLoading || pasturesLoading || retirosLoading || farmLoading || supplementsLoading || profilesLoading || transfersLoading || isSubmitting;

  const pulling = usePullToRefresh(async () => {
    await refreshDistributions();
  });

  // Filter states
  const today = new Date();
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const [startDate, setStartDate] = useState(firstDayOfMonth.toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(today.toISOString().split('T')[0]);
  const [selectedRetiroId, setSelectedRetiroId] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Combined Data
  const records = useMemo(() => {
    return distributions.map(dist => {
      const lot = lots.find(l => l.id === dist.lot_id);
      const pasture = pastures.find(p => p.id === lot?.pasture_id);
      const retiro = retiros.find(r => r.id === pasture?.retiro_id);
      
      return {
        ...dist,
        lotInfo: lot,
        pastureInfo: pasture as unknown as Pasture,
        retiroInfo: retiro
      };
    }).filter(d => d.retiroInfo !== undefined);
  }, [distributions, lots, pastures, retiros]);

  const handleDeleteRecord = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este lançamento permanentemente?')) return;
    setIsSubmitting(true);

    try {
      const { error } = await supabase.from('distributions').delete().eq('id', id);
      if (error) throw error;
      
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      await refreshDistributions();
      toast.success('Lançamento excluído com sucesso!');
    } catch (err) {
      console.error('Error deleting record:', err);
      toast.error('Erro ao excluir lançamento.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Deseja excluir permanentemente os ${selectedIds.size} lançamentos selecionados?`)) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('distributions').delete().in('id', Array.from(selectedIds));
      if (error) throw error;
      
      setSelectedIds(new Set());
      await refreshDistributions();
      toast.success('Lançamentos excluídos com sucesso.');
    } catch (err) {
      console.error(err);
      toast.error('Erro ao realizar exclusão em massa.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const d = r.delivery_date.split('T')[0];
      const matchesDate = d >= startDate && d <= endDate;
      const matchesRetiro = selectedRetiroId === 'all' || r.retiroInfo?.id === selectedRetiroId;
      return matchesDate && matchesRetiro;
    });
  }, [records, startDate, endDate, selectedRetiroId]);

  const pastureStatus = useMemo(() => {
    if (selectedRetiroId === 'all') return null;
    
    // Filtra IDs de pastos que possuem lotes ativos (animal_count > 0)
    const activePastureIds = new Set(lots.filter(l => (l.animal_count || 0) > 0).map(l => l.pasture_id));
    
    // Considera apenas pastos do retiro selecionado que estão ativos
    const retiroPastures = pastures.filter(p => p.retiro_id === selectedRetiroId && activePastureIds.has(p.id));
    
    const pasturesWithLaunches = new Set(filteredRecords.map(r => r.lotInfo?.pasture_id));
    
    const withLaunches = retiroPastures.filter(p => pasturesWithLaunches.has(p.id));
    const withoutLaunches = retiroPastures.filter(p => !pasturesWithLaunches.has(p.id));

    return { withLaunches, withoutLaunches };
  }, [selectedRetiroId, pastures, lots, filteredRecords]);

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredRecords.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredRecords.map(r => r.id)));
    }
  };

  // KPI Calculations
  const bagWeight = farm?.bag_weight_kg || 30;
  const totalBags = filteredRecords.reduce((acc, curr) => acc + Math.ceil(curr.amount_delivered_kg / bagWeight), 0);
  const totalKg = totalBags * bagWeight;
  const uniquePastures = new Set(filteredRecords.map(r => r.lot_id)).size;

  const generatePDFReport = async () => {
    if (filteredRecords.length === 0) return;
    setIsExporting(true);

    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // COLORS FROM BRANDBOOK
      const colorDark = [40, 59, 47]; // #283b2f
      const colorNeon = [118, 171, 61]; // #76ab3d
      const colorBrown = [179, 128, 83]; // #b38053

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

      // SUMMARY DASHBOARD SECTION
      doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
      doc.setFontSize(11);
      doc.text('RESUMO DO PERÍODO', 15, 60);

      const kpiWidth = (pageWidth - 40) / 3;
      const kpiColors = [colorDark, colorNeon, colorBrown];
      const kpiLabels = ['TOTAL DISTRIBUÍDO', 'SACOS ENTREGUES', 'PASTOS ATENDIDOS'];
      const kpiValues = [`${totalKg.toLocaleString()} KG`, `${totalBags} SC`, uniquePastures.toString()];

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

      // KPI CALC FOR CHARTS
      // Dias totais do período
      const startD = new Date(startDate + 'T00:00:00');
      const endD = new Date(endDate + 'T23:59:59');
      const numDays = Math.max(1, Math.ceil((endD.getTime() - startD.getTime()) / (1000 * 60 * 60 * 24)));
      
      const totalExpectedDaily = lots.reduce((acc, l) => {
        let weekly = l.weekly_consumption_kg;
        if (!weekly && l.supplement_id) {
          const supp = supplements.find(s => s.id === l.supplement_id);
          if (supp) {
            weekly = (l.animal_count * supp.consumption_g_day * 7) / 1000;
          }
        }
        return acc + ((weekly || 0) / 7);
      }, 0);
      const totalExpectedPeriod = totalExpectedDaily * numDays;

      const weeksData = [];
      let currentDateObj = new Date(startD);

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
         
         weeksData.push({
            label: `Semana ${weekIndex + 1}`,
            expected,
            delivered
         });
         
         currentDateObj.setDate(currentDateObj.getDate() + 7);
         weekIndex++;
      }

      const periodData = [{
         label: `${numDays} dias`,
         expected: totalExpectedPeriod,
         delivered: totalKg
      }];

      const formatChartValue = (val: number) => {
         return val > 1000 ? (val / 1000).toFixed(1) + 'k' : Math.round(val).toString();
      };

      const drawChart = (title: string, x: number, y: number, width: number, height: number, data: any[]) => {
          const maxVal = Math.max(...data.map(d => Math.max(d.expected, d.delivered)), 1);
          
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
          const chartY = y + 25; // increased top margin slightly
          const chartW = width - 16;
          const chartH = height - 35; // increased bottom margin slightly
          
          doc.setDrawColor(220, 220, 220);
          doc.setLineWidth(0.5);
          doc.line(chartX, chartY + chartH, chartX + chartW, chartY + chartH); // X axis
          
          const numBars = data.length;
          const barGroupW = chartW / numBars;
          const barW = Math.min((barGroupW * 0.7) / 2, 12);
          
          data.forEach((d, i) => {
              const groupCenter = chartX + (i * barGroupW) + (barGroupW / 2);
              const groupX = groupCenter - barW - 1; // added gap
              
              const hExp = (d.expected / maxVal) * chartH;
              const hDel = (d.delivered / maxVal) * chartH;
              
              doc.setFillColor(200, 200, 200);
              doc.rect(groupX, chartY + chartH - hExp, barW, hExp, 'F');
              
              doc.setFillColor(colorNeon[0], colorNeon[1], colorNeon[2]);
              doc.rect(groupX + barW + 2, chartY + chartH - hDel, barW, hDel, 'F'); // added gap
              
              doc.setTextColor(100, 100, 100);
              doc.setFontSize(6);
              doc.text(d.label, groupCenter, chartY + chartH + 6, { align: 'center' });
              
              doc.setFontSize(6); // increased slightly for readability
              doc.setFont('helvetica', 'normal');
              // Expected Value
              doc.setTextColor(120, 120, 120);
              doc.text(formatChartValue(d.expected), groupX + barW/2, chartY + chartH - hExp - 2, { align: 'center' });
              // Delivered Value
              doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
              doc.text(formatChartValue(d.delivered), groupX + barW * 1.5 + 2, chartY + chartH - hDel - 2, { align: 'center' });
          });
      };

      const drawLineChart = (title: string, x: number, y: number, width: number, height: number, data: {label: string, value: number}[]) => {
          doc.setFillColor(250, 250, 250);
          doc.roundedRect(x, y, width, height, 2, 2, 'F');
          
          doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
          doc.setFontSize(8);
          doc.setFont('helvetica', 'bold');
          doc.text(title, x + 5, y + 10);
          
          if (data.length === 0) {
              doc.setFontSize(7);
              doc.text('Sem dados', x + width/2, y + height/2, { align: 'center' });
              return;
          }
          
          const chartX = x + 15;
          const chartY = y + 25; // adjusted
          const chartW = width - 30;
          const chartH = height - 40; // adjusted
          
          const maxVal = Math.max(...data.map(d => d.value), 1);
          
          // Axes
          doc.setDrawColor(220, 220, 220);
          doc.setLineWidth(0.5);
          doc.line(chartX, chartY + chartH, chartX + chartW, chartY + chartH); // X
          
          // data.length === 1 safe guard
          const xStep = data.length > 1 ? chartW / (data.length - 1) : chartW / 2;
          
          let prevX = -1;
          let prevY = -1;
          
          doc.setDrawColor(colorNeon[0], colorNeon[1], colorNeon[2]);
          doc.setLineWidth(1.5);
          
          data.forEach((d, i) => {
              const px = data.length > 1 ? chartX + (i * xStep) : chartX + xStep;
              const py = chartY + chartH - ((d.value / maxVal) * chartH);
              
              if (prevX !== -1) {
                  doc.line(prevX, prevY, px, py);
              }
              prevX = px;
              prevY = py;
          });
          
          data.forEach((d, i) => {
              const px = data.length > 1 ? chartX + (i * xStep) : chartX + xStep;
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
      const retiroFreqMap = new Map<string, {name: string, count: number}>();
      filteredRecords.forEach(r => {
          if (r.retiroInfo) {
             const key = r.retiroInfo.id;
             if (!retiroFreqMap.has(key)) {
                 retiroFreqMap.set(key, { name: r.retiroInfo.name, count: 0 });
             }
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
        headStyles: {
          fillColor: colorDark as any,
          textColor: [255, 255, 255],
          fontSize: 7,
          fontStyle: 'bold',
          halign: 'center'
        },
        styles: { fontSize: 6, cellPadding: 2, halign: 'center' },
        columnStyles: { 0: { halign: 'left' }, 1: { fontStyle: 'bold' } },
        alternateRowStyles: { fillColor: [250, 251, 248] }
      });

      // DETAILED RECORDS SECTION
      doc.addPage();
      doc.setFillColor(colorDark[0], colorDark[1], colorDark[2]);
      doc.rect(0, 0, pageWidth, 20, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('DETALHAMENTO DOS ABASTECIMENTOS', 15, 13);

      let currentY = 30;

      for (const record of filteredRecords) {
        // Break page logic
        if (currentY > 230) {
          doc.addPage();
          currentY = 20;
        }

        // Section Header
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

        // Details
        const cochoQualityLabel = record.cocho_quality === 'good' ? 'BOA' : record.cocho_quality === 'bad' ? 'RUIM' : 'N/A';
        const cochoQualityColor = record.cocho_quality === 'good' ? colorNeon : record.cocho_quality === 'bad' ? colorBrown : [150, 150, 150];
        
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(80, 80, 80);
        doc.text(`Qualidade do Cocho:`, 20, currentY);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(cochoQualityColor[0], cochoQualityColor[1], cochoQualityColor[2]);
        doc.text(cochoQualityLabel, 70, currentY);
        currentY += 6;

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(80, 80, 80);
        doc.text(`Sacos no Cocho:`, 20, currentY);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
        doc.text(`${record.cocho_bags_added || 0} sacos`, 70, currentY);
        currentY += 6;

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(80, 80, 80);
        doc.text(`Tem Reservatório:`, 20, currentY);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
        doc.text(record.has_reservoir ? 'SIM' : 'NÃO', 70, currentY);
        currentY += 6;

        if (record.has_reservoir) {
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(80, 80, 80);
          doc.text(`Reservatório (antes):`, 20, currentY);
          doc.setFont('helvetica', 'bold');
          doc.text(`${record.reservoir_bags_before || 0} sacos`, 75, currentY);
          currentY += 6;

          doc.setFont('helvetica', 'normal');
          doc.setTextColor(80, 80, 80);
          doc.text(`Reservatório (adicionado):`, 20, currentY);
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
            mapImg.crossOrigin = "Anonymous";
            mapImg.src = mapUrl;
            
            await new Promise((resolve) => {
              mapImg.onload = resolve;
              mapImg.onerror = resolve;
            });
            
            if (mapImg.width > 0) {
              if (currentY + 60 > 280) {
                doc.addPage();
                currentY = 20;
              }
              doc.addImage(mapImg, 'JPEG', 20, currentY, 90, 60);
              currentY += 65;
            }
          } catch (e) {
            console.warn('Erro ao carregar mapa:', e);
          }
        }

        currentY += 8;
      }

      // FOOTER CALL
      const totalPages = (doc as any).internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(7);
        doc.setTextColor(150, 150, 150);
        doc.text(`MÁXIMA AGRONEGÓCIOS - Sistema Agro-Inteligência | Página ${i} de ${totalPages}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
      }

      doc.save(`relatorio_maxima_${startDate}_${endDate}.pdf`);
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
        
        // Gerar a lista de dias do período
        const daysList: Date[] = [];
        let tempDate = new Date(startPeriod);
        while (tempDate <= endPeriod) {
          daysList.push(new Date(tempDate));
          tempDate.setDate(tempDate.getDate() + 1);
        }

        // Filtrar transferências concluídas deste pasto no período
        const transferenciasDoPasto = (transfers || [])
          .filter(t => t.pasture_origem_id === lot.pasture_id || 
                       (t.destinos && t.destinos.some((d: any) => d.pasture_destino_id === lot.pasture_id)))
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        // Lote arquivado: os animais zerados contam até a data do arquivamento
        const lotTransfers = comSaidaDoArquivamento(lot, transferenciasDoPasto);

        let runningCount = lot.animal_count || 0;
        let lotAnimalDays = 0;
        let expectedTotalKg = 0;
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

        const pasture = pastures.find(p => p.id === lot.pasture_id);
        const retiro = retiros.find(r => r.id === pasture?.retiro_id);
        
        if (!retiro) return null;
        
        const numDays = Math.max(1, Math.ceil((endPeriod.getTime() - (new Date(lot.created_at || '1970-01-01T00:00:00') > startPeriod ? new Date(lot.created_at || '1970-01-01T00:00:00') : startPeriod).getTime()) / (1000 * 60 * 60 * 24)));

        return {
          retiroName: retiro.name,
          pastureName: pasture?.name || 'N/A',
          lotName: lot.name,
          animalCount: lot.animal_count,
          daysInPeriod: numDays,
          lotAnimalDays,
          expectedGcabDay,
          deliveredGcabDay,
          expectedTotalKg,
          deliveredKg,
          deviationPercent
        };
      }).filter(Boolean) as any[];

      // sort by Retiro, then Pasture
      deviationsData.sort((a, b) => a.retiroName.localeCompare(b.retiroName) || a.pastureName.localeCompare(b.pastureName));

      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      const colorDark = [40, 59, 47]; // #283b2f
      const colorNeon = [118, 171, 61]; // #76ab3d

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
        // ignore
      }
      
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

      // ACCENT LINE
      doc.setFillColor(colorNeon[0], colorNeon[1], colorNeon[2]);
      doc.rect(0, 45, pageWidth, 2, 'F');

      let sumExpectedKg = 0;
      let sumDeliveredKg = 0;
      let sumAnimalDays = 0;

      deviationsData.forEach(d => {
         sumExpectedKg += d.expectedTotalKg;
         sumDeliveredKg += d.deliveredKg;
         sumAnimalDays += d.lotAnimalDays;
      });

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
      
      const kpiColors2 = [
         [200, 200, 200], 
         colorNeon, 
         globalDeviation > 10 ? [180, 50, 50] : globalDeviation < -10 ? [180, 100, 20] : [50, 150, 50] 
      ];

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

      // CHARTS: Averages by Retiro
      const retiroAggregates = new Map<string, { expectedTotalKg: number; deliveredKg: number; lotAnimalDays: number }>();
      deviationsData.forEach(d => {
         if (!retiroAggregates.has(d.retiroName)) {
            retiroAggregates.set(d.retiroName, { expectedTotalKg: 0, deliveredKg: 0, lotAnimalDays: 0 });
         }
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

      const drawDevChart = (title: string, x: number, y: number, width: number, height: number, data: any[]) => {
          const maxVal = Math.max(...data.map(d => Math.max(d.expected, d.delivered)), 1);
          
          doc.setFillColor(250, 250, 250);
          doc.roundedRect(x, y, width, height, 2, 2, 'F');
          doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
          doc.setFontSize(8);
          doc.setFont('helvetica', 'bold');
          doc.text(title, x + 5, y + 10);
          
          if (data.length === 0) {
              doc.setFontSize(7);
              doc.text('Sem dados', x + width/2, y + height/2, { align: 'center' });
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
          
          const numBars = data.length;
          const barGroupW = chartW / numBars;
          const barW = Math.min((barGroupW * 0.7) / 2, 12);
          
          data.forEach((d, i) => {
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
              doc.text(formatChartValue(d.expected), groupX + barW/2, chartY + chartH - hExp - 2, { align: 'center' });
              
              doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
              doc.text(formatChartValue(d.delivered), groupX + barW * 1.5 + 2, chartY + chartH - hDel - 2, { align: 'center' });
          });
      };

      drawDevChart('MÉDIA ESPERADA VS REALIZADA (g/cab/dia) POR RETIRO', 15, 78, pageWidth - 30, 45, retiroChartData);

      const tableData = deviationsData.map(d => {
        return [
          d.retiroName,
          d.pastureName,
          d.lotName,
          Math.round(d.lotAnimalDays / d.daysInPeriod).toString(),
          d.daysInPeriod.toString(),
          Math.round(d.expectedGcabDay).toString() + 'g',
          Math.round(d.deliveredGcabDay).toString() + 'g',
          d.deviationPercent > 0 ? `+${d.deviationPercent.toFixed(1)}%` : `${d.deviationPercent.toFixed(1)}%`
        ];
      });

      autoTable(doc, {
        startY: 128,
        head: [['Retiro', 'Pasto', 'Lote', 'Cab', 'Dias', 'Esp. (g/cab/d)', 'Real. (g/cab/d)', 'Desvio (%)']],
        body: tableData,
        theme: 'grid',
        headStyles: {
          fillColor: colorDark as any,
          textColor: [255, 255, 255],
          fontSize: 8,
          fontStyle: 'bold',
          halign: 'center'
        },
        styles: { fontSize: 7, cellPadding: 3, halign: 'center' },
        columnStyles: { 0: { halign: 'left' }, 1: { halign: 'left' }, 2: { halign: 'left', fontStyle: 'bold' } },
        didParseCell: function(data: any) {
           if (data.section === 'body' && data.column.index === 7) {
              const val = parseFloat(data.cell.raw.replace('%','').replace('+',''));
              if (val > 10) {
                 data.cell.styles.textColor = [180, 50, 50] as any; // Red
                 data.cell.styles.fontStyle = 'bold';
              } else if (val < -10) {
                 data.cell.styles.textColor = [180, 100, 20] as any; // Orange
                 data.cell.styles.fontStyle = 'bold';
              } else {
                 data.cell.styles.textColor = [50, 150, 50] as any; // Green
              }
           }
        }
      });

      // FOOTER CALL
      const totalPages = (doc as any).internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(7);
        doc.setTextColor(150, 150, 150);
        doc.text(`MÁXIMA AGRONEGÓCIOS - Sistema Agro-Inteligência | Página ${i} de ${totalPages}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
      }

      doc.save(`desvios_consumo_${startDate}_${endDate}.pdf`);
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
      // Passamos todos os registros do retiro (mesmo fora da data) para calcular consumo retroativo
      const recordsForExcel = records.filter(r => 
        selectedRetiroId === 'all' || r.retiroInfo?.id === selectedRetiroId
      );

      await exportToExcel({
        records: recordsForExcel,
        retiros,
        pastures,
        lots,
        supplements,
        profiles,
        farm,
        startDate,
        endDate,
        transfers
      });
      toast.success('Relatório Excel gerado com sucesso!');
    } catch (err) {
      console.error('Error generating Excel:', err);
      toast.error('Erro ao gerar relatório Excel.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  if (loading) {
     return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)', fontFamily: 'var(--font-display)', color: 'var(--text-primary)', fontWeight: 800 }}>Carregando histórico...</div>;
  }

  return (
    <div className="reveal page-container">
      {pulling && (
        <div className="pull-to-refresh-indicator">
          <Activity className="animate-spin" size={20} />
          <span>Sincronizando...</span>
        </div>
      )}
      
      <header className="page-header">
        <div className="responsive-header">
          <div>
            <h1 className="page-title">Histórico</h1>
            <p className="page-subtitle">Auditorias e repasses em campo.</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {distStale && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', background: 'rgba(166, 123, 91, 0.1)', borderRadius: '12px', border: '1px solid rgba(166, 123, 91, 0.3)' }}>
                <CloudOff size={14} color="var(--accent-brown)" />
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-brown)', fontWeight: '700' }}>Dados desatualizados</span>
                <button
                  onClick={() => { refreshDistributions(); toast.success('Histórico atualizado!'); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '2px' }}
                  title="Atualizar dados"
                >
                  <RefreshCw size={14} color="var(--accent-brown)" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* KPI Cards Section */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: '16px', marginBottom: '32px' }}>
        <div className="card" style={{ background: 'var(--brand-gradient)', color: 'var(--primary-foreground)', border: 'none' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
             <span style={{ fontSize: '0.75rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.1em', opacity: 0.9 }}>Carga Distribulda (Mês)</span>
             <BarChart3 size={20} opacity={0.8} />
           </div>
           <div style={{ fontSize: '2.4rem', fontWeight: 900, fontFamily: 'var(--font-display)' }}>
             {totalBags} <small style={{ fontSize: '1rem', fontWeight: 700 }}>SC</small>
           </div>
           <p style={{ margin: '8px 0 0', fontSize: '0.8rem', opacity: 0.9, fontWeight: 600 }}>Total de {totalKg.toLocaleString()}kg movimentados</p>
        </div>

        <div className="card" style={{ border: '1px solid var(--glass-border)', background: 'var(--white)' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
             <span style={{ fontSize: '0.75rem', fontWeight: 900, textTransform: 'uppercase', color: 'var(--primary-neon)', letterSpacing: '0.1em' }}>Pastos Atendidos</span>
             <CheckCircle2 size={20} color="var(--primary-neon)" />
           </div>
           <div style={{ fontSize: '2.4rem', fontWeight: 900, fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
             {uniquePastures}
           </div>
           <p style={{ margin: '8px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Unidades produtivas visitadas</p>
        </div>

        <div className="card" style={{ border: '1px solid var(--glass-border)', background: 'var(--white)' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
             <span style={{ fontSize: '0.75rem', fontWeight: 900, textTransform: 'uppercase', color: 'var(--accent-brown)', letterSpacing: '0.1em' }}>Frequência</span>
             <Calendar size={20} color="var(--accent-brown)" />
           </div>
           <div style={{ fontSize: '2.4rem', fontWeight: 900, fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
             {filteredRecords.length}
           </div>
           <p style={{ margin: '8px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Registros de auditoria no período</p>
        </div>
      </div>

      {/* Section Header with Export Action */}
      <div className="card-header responsive-header" style={{ marginTop: '32px', marginBottom: '16px', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        <h2 style={{ fontSize: '1.2rem', color: 'var(--text-primary)', fontWeight: 900 }}>REGISTROS</h2>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button 
            onClick={generateDeviationsReport}
            disabled={isExporting}
            className={`btn-primary ${isExporting ? 'ghost' : ''}`}
            style={{ padding: '10px 16px', background: 'var(--accent-brown)' }}
          >
            {isExporting ? <Activity size={18} className="animate-spin" /> : <Activity size={18} />}
            <span>DESVIOS (PDF)</span>
          </button>
          <button 
            onClick={generatePDFReport}
            disabled={filteredRecords.length === 0 || isExporting}
            className={`btn-primary ${filteredRecords.length === 0 || isExporting ? 'ghost' : ''}`}
            style={{ padding: '10px 16px' }}
          >
            {isExporting ? <Activity size={18} className="animate-spin" /> : <FileText size={18} />}
            <span>AUDITORIA (PDF)</span>
          </button>
          <button 
            onClick={handleExportExcel}
            disabled={filteredRecords.length === 0 || isExportingExcel}
            className={`btn-primary ${filteredRecords.length === 0 || isExportingExcel ? 'ghost' : ''}`}
            style={{ padding: '10px 16px', background: 'var(--primary-neon)' }}
          >
            {isExportingExcel ? <Activity size={18} className="animate-spin" /> : <Table size={18} />}
            <span>PLANILHA (XLSX)</span>
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <div className="card" style={{ marginBottom: '24px', background: 'var(--main-bg)', border: '1px solid var(--glass-border)', padding: '16px' }}>
         <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
               <Filter size={18} color="var(--primary-dark)" />
               <span style={{ fontWeight: 800, fontSize: '0.7rem', color: 'var(--text-primary)' }}>PERÍODO:</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 'min(100%, 280px)' }}>
               <div style={{ flex: 1 }}>
                 <input 
                   type="date" 
                   value={startDate} 
                   onChange={e => setStartDate(e.target.value)}
                   style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--glass-border)', fontFamily: 'var(--font-body)', fontWeight: 600 }}
                 />
               </div>
               <ChevronRight size={16} color="var(--text-secondary)" />
               <div style={{ flex: 1 }}>
                 <input 
                   type="date" 
                   value={endDate} 
                   onChange={e => setEndDate(e.target.value)}
                   style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--glass-border)', fontFamily: 'var(--font-body)', fontWeight: 600 }}
                 />
               </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', borderLeft: '1px solid var(--glass-border)', paddingLeft: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Warehouse size={18} color="var(--primary-dark)" />
                <span style={{ fontWeight: 800, fontSize: '0.7rem', color: 'var(--text-primary)' }}>RETIRO:</span>
              </div>
              <select
                value={selectedRetiroId}
                onChange={e => setSelectedRetiroId(e.target.value)}
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--glass-border)', fontFamily: 'var(--font-body)', fontWeight: 600, minWidth: '150px' }}
              >
                <option value="all">Todos os Retiros</option>
                {retiros.map(r => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
         </div>
      </div>

      {/* Pasture Status Section (Visible only when a Retiro is selected) */}
      {pastureStatus && (
        <div style={{ marginBottom: '32px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '20px' }}>
          <div className="card" style={{ background: 'var(--white)', border: '1px solid var(--glass-border)' }}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 900, color: 'var(--primary-neon)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={18} /> PASTOS ATENDIDOS NO PERÍODO ({pastureStatus.withLaunches.length})
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {pastureStatus.withLaunches.length === 0 ? (
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Nenhum pasto atendido.</span>
              ) : (
                pastureStatus.withLaunches.map(p => (
                  <span key={p.id} style={{ padding: '6px 12px', background: 'rgba(118, 171, 61, 0.1)', color: 'var(--primary-neon)', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 700, border: '1px solid rgba(118, 171, 61, 0.2)' }}>
                    {p.name}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="card" style={{ background: 'var(--white)', border: '1px solid var(--glass-border)' }}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 900, color: 'var(--accent-brown)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={18} /> PASTOS SEM LANÇAMENTOS ({pastureStatus.withoutLaunches.length})
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {pastureStatus.withoutLaunches.length === 0 ? (
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Todos os pastos foram atendidos!</span>
              ) : (
                pastureStatus.withoutLaunches.map(p => (
                  <span key={p.id} style={{ padding: '6px 12px', background: 'rgba(179, 128, 83, 0.1)', color: 'var(--accent-brown)', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 700, border: '1px solid rgba(179, 128, 83, 0.2)' }}>
                    {p.name}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Actions Toolbar */}
      {filteredRecords.length > 0 && profile?.role === 'admin' && (
        <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--white)', padding: '12px 20px', borderRadius: '12px', border: '1px solid var(--glass-border)', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
             <input 
               type="checkbox" 
               checked={selectedIds.size > 0 && selectedIds.size === filteredRecords.length}
               onChange={toggleSelectAll}
               style={{ width: '18px', height: '18px', cursor: 'pointer' }}
             />
             <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>
               {selectedIds.size > 0 ? `${selectedIds.size} SELECIONADOS` : 'SELECIONAR TUDO NO FILTRO'}
             </span>
          </div>
          {selectedIds.size > 0 && (
            <button 
              onClick={handleBulkDelete}
              className="btn-primary"
              style={{ background: 'var(--accent-brown)', padding: '8px 16px', fontSize: '0.75rem' }}
            >
              <Trash2 size={14} /> EXCLUIR SELECIONADOS
            </button>
          )}
        </div>
      )}

      <div className="grid-responsive" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))', gap: '20px' }}>
        {filteredRecords.length === 0 ? (
           <div style={{ padding: '40px', textAlign: 'center', gridColumn: '1 / -1', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>Nenhum histórico encontrado para este período.</div>
        ) : (
           filteredRecords.map(record => {
             const deliveryDate = new Date(record.delivery_date);
             const farmBagWeight = farm?.bag_weight_kg || 30;
             const bags = Math.ceil(record.amount_delivered_kg / farmBagWeight);
             const isSelected = selectedIds.has(record.id);

             return (
               <div key={record.id} className="card card-hover" style={{ 
                 display: 'flex', 
                 flexDirection: 'column', 
                 gap: '16px', 
                 border: isSelected ? '2px solid var(--primary-neon)' : '1px solid var(--glass-border)', 
                 background: isSelected ? 'rgba(118,171,61,0.02)' : 'var(--white)',
                 position: 'relative'
               }}>
                 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                   <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                     <input 
                       type="checkbox" 
                       checked={isSelected}
                       onChange={() => toggleSelection(record.id)}
                       style={{ width: '20px', height: '20px', marginTop: '4px', cursor: 'pointer' }}
                     />
                     <div>
                       <h3 style={{ fontSize: '1.2rem', color: 'var(--text-primary)', fontFamily: 'var(--font-display)', fontWeight: 800, marginBottom: '4px', letterSpacing: '0.05em' }}>
                         {record.pastureInfo?.name || 'Pasto Desconhecido'}
                       </h3>
                       <p style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', color: 'var(--support-green-light)', fontWeight: 700 }}>
                         <MapPin size={12} /> {record.retiroInfo?.name || 'Rota'}
                       </p>
                     </div>
                   </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <div style={{ textAlign: 'right' }}>
                        <p style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-primary)', opacity: 0.6, letterSpacing: '0.1em' }}>Data</p>
                        <p style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)' }}>{deliveryDate.toLocaleDateString()}</p>
                        <p style={{ fontSize: '0.7rem', color: 'var(--support-green-light)', fontWeight: 600 }}>{deliveryDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                      </div>
                      {profile?.role === 'admin' && (
                        <button 
                          onClick={() => handleDeleteRecord(record.id)}
                          style={{ background: 'rgba(179,128,83,0.1)', border: '1px solid rgba(179,128,83,0.2)', color: 'var(--accent-brown)', padding: '6px', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          title="Excluir Lançamento"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                 </div>

                 <div style={{ display: 'flex', gap: '12px' }}>
                   <div style={{ flex: 1, background: 'var(--main-bg)', padding: '12px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '12px', border: '1px solid var(--glass-border)' }}>
                     <div style={{ width: '32px', height: '32px', background: 'var(--brand-gradient)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Package size={16} color="#fff" />
                     </div>
                     <div>
                       <p style={{ fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-primary)', letterSpacing: '0.05em' }}>Abastecido</p>
                       <p style={{ fontSize: '1.1rem', fontWeight: 900, color: 'var(--text-primary)' }}>{bags} <small style={{ fontSize: '0.7rem', fontWeight: 700 }}>sacos</small></p>
                     </div>
                   </div>
                 </div>

                 {/* Distribution Details */}
                 <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--glass-border)', borderBottom: '1px solid var(--glass-border)', padding: '12px 0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>Qualidade do Cocho</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 800, color: record.cocho_quality === 'good' ? 'var(--primary-neon)' : record.cocho_quality === 'bad' ? 'var(--accent-brown)' : 'var(--text-secondary)' }}>
                        {record.cocho_quality === 'good' ? <><CheckCircle2 size={14} /> BOA</> : record.cocho_quality === 'bad' ? <><AlertCircle size={14} /> RUIM</> : <span>N/A</span>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>Sacos no Cocho</span>
                      <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-primary)' }}>{record.cocho_bags_added || 0} sacos</span>
                    </div>
                    {record.has_reservoir && (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Warehouse size={14} color="var(--primary-neon)" /> Reservatório
                          </span>
                          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary-neon)' }}>SIM</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingLeft: '18px' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Antes do abastecimento</span>
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>{record.reservoir_bags_before || 0} sacos</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingLeft: '18px' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Adicionados</span>
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>{record.reservoir_bags_added || 0} sacos</span>
                        </div>
                      </>
                    )}
                    {!record.has_reservoir && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>Reservatório</span>
                        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-secondary)' }}>Não possui</span>
                      </div>
                    )}
                 </div>

                  {/* Observação do campo */}
                  {record.notes && (
                    <div style={{
                      display: 'flex',
                      gap: '10px',
                      padding: '12px',
                      background: 'rgba(179,128,83,0.06)',
                      border: '1px solid rgba(179,128,83,0.2)',
                      borderRadius: '12px',
                      marginTop: '4px'
                    }}>
                      <MessageSquare size={16} color="var(--accent-brown)" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <div>
                        <div style={{ fontSize: '0.6rem', fontWeight: 900, color: 'var(--accent-brown)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '4px' }}>Observação</div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: '1.4', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{record.notes}</div>
                      </div>
                    </div>
                  )}

                  {record.latitude && record.longitude && (
                    <a 
                      href={`https://www.google.com/maps/search/?api=1&query=${record.latitude},${record.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary"
                      style={{ 
                        textDecoration: 'none', justifyContent: 'center', padding: '12px', 
                        fontSize: '0.85rem', gap: '8px', background: 'var(--brand-gradient)', 
                        color: '#ffffff', border: 'none', fontWeight: 900, letterSpacing: '0.1em',
                        fontFamily: 'var(--font-display)' 
                      }}
                    >
                      <MapPin size={16} /> Ver no Mapa GPS
                    </a>
                  )}
                </div>
             )
           })
        )}
      </div>
    </div>
    );
  };
  
  export default DistributionHistory;
