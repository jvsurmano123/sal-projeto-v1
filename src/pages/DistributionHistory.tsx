import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { usePullToRefresh } from '../hooks/usePullToRefresh';
import type { DistributionLog, Profile, Lot, Pasture, Retiro } from '../types';
import { MapPin, Package, CheckSquare, XSquare, AlertCircle, Camera, CheckCircle2, X, Trash2, Calendar, Filter, ChevronRight, BarChart3, FileText, Activity } from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

interface HistoryProps {
  profile: Profile | null;
}

interface ExtendedRecord extends DistributionLog {
  lotInfo?: Lot;
  pastureInfo?: Pasture;
  retiroInfo?: Retiro;
}

interface FarmConfig {
  name: string;
  bag_weight_kg: number;
}

const DistributionHistory: React.FC<HistoryProps> = ({ profile }) => {
  const [records, setRecords] = useState<ExtendedRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [farm, setFarm] = useState<FarmConfig | null>(null);
  const [photoModal, setPhotoModal] = useState<{ url: string; title: string } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  
  const pulling = usePullToRefresh(async () => {
    await loadHistory();
  });

  // Filter states
  const today = new Date();
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const [startDate, setStartDate] = useState(firstDayOfMonth.toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(today.toISOString().split('T')[0]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (profile?.farm_id) {
      loadHistory();
    }
  }, [profile]);

  const loadHistory = async () => {
    setLoading(true);
    const { data: lots } = await supabase.from('lots').select('*').eq('farm_id', profile?.farm_id);
    const { data: pastures } = await supabase.from('pastures').select('*, retiros!inner(*)').eq('retiros.farm_id', profile?.farm_id);
    const { data: retiros } = await supabase.from('retiros').select('*').eq('farm_id', profile?.farm_id);
    const { data: farmData } = await supabase.from('farms').select('name, bag_weight_kg').eq('id', profile?.farm_id).single();
    
    if (farmData) setFarm(farmData);

    const { data: dists } = await supabase.from('distributions')
      .select('*')
      .order('delivery_date', { ascending: false });

    if (lots && pastures && retiros && dists) {
      const extended: ExtendedRecord[] = dists.map(dist => {
        const lot = lots.find(l => l.id === dist.lot_id);
        const pasture = pastures.find(p => p.id === lot?.pasture_id);
        const retiro = retiros.find(r => r.id === pasture?.retiro_id);
        
        return {
          ...dist,
          lotInfo: lot,
          pastureInfo: pasture as Pasture | undefined,
          retiroInfo: retiro
        };
      }).filter(d => d.retiroInfo !== undefined);

      setRecords(extended);
    }
    setLoading(false);
  };

  const handleDeleteRecord = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este lançamento permanentemente?')) return;

    try {
      const { error } = await supabase.from('distributions').delete().eq('id', id);
      if (error) throw error;
      setRecords(prev => prev.filter(r => r.id !== id));
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      alert('Lançamento excluído com sucesso.');
    } catch (err) {
      console.error(err);
      alert('Erro ao excluir lançamento.');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Deseja excluir permanentemente os ${selectedIds.size} lançamentos selecionados?`)) return;

    setLoading(true);
    try {
      const { error } = await supabase.from('distributions').delete().in('id', Array.from(selectedIds));
      if (error) throw error;
      setRecords(prev => prev.filter(r => !selectedIds.has(r.id)));
      setSelectedIds(new Set());
      alert('Lançamentos excluídos com sucesso.');
    } catch (err) {
      console.error(err);
      alert('Erro ao realizar exclusão em massa.');
    } finally {
      setLoading(false);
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

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredRecords.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredRecords.map(r => r.id)));
    }
  };

  const filteredRecords = records.filter(r => {
    const d = r.delivery_date.split('T')[0];
    return d >= startDate && d <= endDate;
  });

  // KPI Calculations
  const bagWeight = farm?.bag_weight_kg || 30;
  const totalBags = filteredRecords.reduce((acc, curr) => acc + Math.ceil(curr.amount_delivered_kg / bagWeight), 0);
  const totalKg = totalBags * bagWeight;
  const uniquePastures = new Set(filteredRecords.map(r => r.lot_id)).size;

  const getBase64Image = async (url: string): Promise<string> => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (err) {
      console.error('Error converting image to base64:', err);
      return '';
    }
  };

  const svgToPngBase64 = async (svgUrl: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width * 2; // High res
        canvas.height = img.height * 2;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = 'white'; // background if needed
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/png'));
        } else reject('Canvas context failed');
      };
      img.onerror = reject;
      img.src = svgUrl;
    });
  };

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

      // LOGO CONVERSION
      let logoBase64 = '';
      try {
        logoBase64 = await svgToPngBase64('/src/assets/logo.svg');
      } catch (e) {
        console.warn('Logo could not be loaded for PDF', e);
      }

      // HEADER - WHITE BACKGROUND FOR LOGO CONTRAST
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, pageWidth, 45, 'F');
      
      // LOGO AREA
      if (logoBase64) {
        doc.addImage(logoBase64, 'PNG', 15, 12, 53, 17.3); // High resolution scaling
      } else {
        doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(22);
        doc.text('MÁXIMA', 15, 22);
      }
      
      doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text('RELATÓRIO EXECUTIVO DE AUDITORIA', pageWidth - 80, 18);
      
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('AGRO-INTELIGÊNCIA', pageWidth - 80, 26);
      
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
      const tableData = filteredRecords.map(r => [
        new Date(r.delivery_date).toLocaleString(),
        r.pastureInfo?.name || 'N/A',
        r.retiroInfo?.name || 'N/A',
        `${Math.ceil(r.amount_delivered_kg / bagWeight)} SC`,
        r.has_cocho ? 'PRESERV.' : 'DANIF.',
        r.had_salt ? 'SOBROU' : 'ZERAFO'
      ]);

      autoTable(doc, {
        startY: 95,
        head: [['Data/Hora', 'Pasto', 'Retiro', 'Qtd (Sacos)', 'Estado Cocho', 'Status Sal']],
        body: tableData,
        theme: 'grid',
        headStyles: { 
          fillColor: colorDark as any, 
          textColor: [255, 255, 255], 
          fontSize: 8, 
          fontStyle: 'bold',
          halign: 'center'
        },
        styles: { fontSize: 7, cellPadding: 2, halign: 'center' },
        columnStyles: { 0: { halign: 'left' }, 1: { fontStyle: 'bold' } },
        alternateRowStyles: { fillColor: [250, 251, 248] }
      });

      // FIELD AUDIT EVIDENCE (PHOTO ANNEX)
      doc.addPage();
      doc.setFillColor(colorDark[0], colorDark[1], colorDark[2]);
      doc.rect(0, 0, pageWidth, 20, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('EVIDÊNCIAS DE CAMPO E AUDITORIA FOTOGRÁFICA', 15, 13);

      let currentY = 30;

      for (const record of filteredRecords) {
        // Break page logic
        if (currentY > 220) {
          doc.addPage();
          currentY = 20;
        }

        // Section Title
      // Section Header (Audit Row)
        doc.setFillColor(248, 248, 248);
        doc.rect(15, currentY, pageWidth - 30, 8, 'F');
        doc.setFillColor(colorNeon[0], colorNeon[1], colorNeon[2]);
        doc.rect(15, currentY, 2, 8, 'F');
        
        doc.setTextColor(colorDark[0], colorDark[1], colorDark[2]);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        const recordDate = new Date(record.delivery_date);
        doc.text(`PASTO: ${record.pastureInfo?.name || 'N/A'} | DATA: ${recordDate.toLocaleDateString()} ${recordDate.toLocaleTimeString()}`, 20, currentY + 5.5);
        currentY += 12;

        const photos = [
          { url: record.cocho_before_photo_url, label: 'COCHO (ANTES)' },
          { url: record.cocho_after_photo_url, label: 'COCHO (DEPOIS)' },
          { url: record.reservoir_before_photo_url, label: 'RES. (ANTES)' },
          { url: record.reservoir_after_photo_url, label: 'RES. (DEPOIS)' }
        ].filter(p => p.url);

        if (photos.length > 0) {
          let photoX = 15;
          const photoW = (pageWidth - 45) / 4;
          const photoH = photoW * 0.75;

          for (const photo of photos) {
            const base64 = await getBase64Image(photo.url!);
            if (base64) {
              // Photo background/border
              doc.setDrawColor(200, 200, 200);
              doc.rect(photoX, currentY, photoW, photoH, 'D');
              
              doc.addImage(base64, 'JPEG', photoX + 1, currentY + 1, photoW - 2, photoH - 2);
              
              doc.setTextColor(120, 120, 120);
              doc.setFontSize(6);
              doc.setFont('helvetica', 'bold');
              doc.text(photo.label, photoX + (photoW / 2), currentY + photoH + 4, { align: 'center' });
              
              photoX += photoW + 5;
            }
          }
          currentY += photoH + 18;
        } else {
          doc.setFontSize(8);
          doc.setFont('helvetica', 'italic');
          doc.text('Nenhuma evidência fotográfica disponível para este lançamento.', 18, currentY);
          currentY += 12;
        }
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
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('Erro ao gerar relatório PDF profissional.');
    } finally {
      setIsExporting(false);
    }
  };

  if (loading) {
     return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)', fontFamily: 'var(--font-display)', color: 'var(--primary-dark)', fontWeight: 800 }}>Carregando histórico...</div>;
  }

  return (
    <div className="reveal page-container">
      {pulling && (
        <div className="pull-to-refresh-indicator">
          <Activity className="animate-spin" size={20} />
          <span>Sincronizando...</span>
        </div>
      )}
      <header className="page-header" style={{ marginBottom: '40px' }}>
        <div>
          <h1 className="page-title" style={{ letterSpacing: '0.15em' }}>Dashboard de Histórico</h1>
          <p className="page-subtitle">Acompanhe todos os repasses e auditorias em campo.</p>
        </div>
      </header>

      {/* KPI Cards Section */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', marginBottom: '32px' }}>
        <div className="card" style={{ background: 'var(--brand-gradient)', color: '#fff', border: 'none' }}>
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
           <div style={{ fontSize: '2.4rem', fontWeight: 900, fontFamily: 'var(--font-display)', color: 'var(--primary-dark)' }}>
             {uniquePastures}
           </div>
           <p style={{ margin: '8px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Unidades produtivas visitadas</p>
        </div>

        <div className="card" style={{ border: '1px solid var(--glass-border)', background: 'var(--white)' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
             <span style={{ fontSize: '0.75rem', fontWeight: 900, textTransform: 'uppercase', color: 'var(--accent-brown)', letterSpacing: '0.1em' }}>Frequência</span>
             <Calendar size={20} color="var(--accent-brown)" />
           </div>
           <div style={{ fontSize: '2.4rem', fontWeight: 900, fontFamily: 'var(--font-display)', color: 'var(--primary-dark)' }}>
             {filteredRecords.length}
           </div>
           <p style={{ margin: '8px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Registros de auditoria no período</p>
        </div>
      </div>

      {/* Section Header with Export Action */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', marginTop: '40px' }}>
        <h2 style={{ fontSize: '1.8rem', color: 'var(--primary-dark)', fontFamily: 'var(--font-display)', fontWeight: 900, letterSpacing: '0.05em' }}>REGISTROS</h2>
        <button 
          onClick={generatePDFReport}
          disabled={filteredRecords.length === 0 || isExporting}
          style={{ 
            background: 'var(--brand-gradient)', 
            color: '#fff', 
            border: 'none', 
            padding: '10px 24px', 
            borderRadius: '12px', 
            fontSize: '0.9rem', 
            fontWeight: 800, 
            fontFamily: 'var(--font-display)', 
            cursor: (filteredRecords.length === 0 || isExporting) ? 'not-allowed' : 'pointer', 
            display: 'flex', 
            alignItems: 'center', 
            gap: '12px',
            opacity: (filteredRecords.length === 0 || isExporting) ? 0.6 : 1,
            boxShadow: '0 4px 15px rgba(118,171,61,0.3)',
            transition: 'all 0.2s'
          }}
        >
          {isExporting ? (
            <>CARREGANDO FOTOS...</>
          ) : (
            <><FileText size={18} /> EXPORTAR PDF</>
          )}
        </button>
      </div>

      {/* Filter Section */}
      <div className="card" style={{ marginBottom: '24px', background: 'var(--main-bg)', border: '1px solid var(--glass-border)', padding: '16px' }}>
         <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
               <Filter size={18} color="var(--primary-dark)" />
               <span style={{ fontWeight: 800, fontSize: '0.8rem', color: 'var(--primary-dark)' }}>FILTRAR POR PERÍODO:</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
               <div style={{ flex: 1, minWidth: '140px' }}>
                 <input 
                   type="date" 
                   value={startDate} 
                   onChange={e => setStartDate(e.target.value)}
                   style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--glass-border)', fontFamily: 'var(--font-body)', fontWeight: 600 }}
                 />
               </div>
               <ChevronRight size={16} color="var(--text-secondary)" />
               <div style={{ flex: 1, minWidth: '140px' }}>
                 <input 
                   type="date" 
                   value={endDate} 
                   onChange={e => setEndDate(e.target.value)}
                   style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--glass-border)', fontFamily: 'var(--font-body)', fontWeight: 600 }}
                 />
               </div>
            </div>
         </div>
      </div>

      {/* Bulk Actions Toolbar */}
      {filteredRecords.length > 0 && (
        <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--white)', padding: '12px 20px', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
             <input 
               type="checkbox" 
               checked={selectedIds.size > 0 && selectedIds.size === filteredRecords.length}
               onChange={toggleSelectAll}
               style={{ width: '18px', height: '18px', cursor: 'pointer' }}
             />
             <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--primary-dark)' }}>
               {selectedIds.size > 0 ? `${selectedIds.size} SELECIONADOS` : 'SELECIONAR TUDO NO FILTRO'}
             </span>
          </div>
          {selectedIds.size > 0 && (
            <button 
              onClick={handleBulkDelete}
              style={{ background: 'var(--accent-brown)', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 900, fontFamily: 'var(--font-display)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              <Trash2 size={14} /> EXCLUIR SELECIONADOS
            </button>
          )}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '20px' }}>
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
                       <h3 style={{ fontSize: '1.2rem', color: 'var(--primary-dark)', fontFamily: 'var(--font-display)', fontWeight: 800, marginBottom: '4px', letterSpacing: '0.05em' }}>
                         {record.pastureInfo?.name || 'Pasto Desconhecido'}
                       </h3>
                       <p style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', color: 'var(--support-green-light)', fontWeight: 700 }}>
                         <MapPin size={12} /> {record.retiroInfo?.name || 'Rota'}
                       </p>
                     </div>
                   </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <div style={{ textAlign: 'right' }}>
                        <p style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--primary-dark)', opacity: 0.6, letterSpacing: '0.1em' }}>Data</p>
                        <p style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--primary-dark)' }}>{deliveryDate.toLocaleDateString()}</p>
                        <p style={{ fontSize: '0.7rem', color: 'var(--support-green-light)', fontWeight: 600 }}>{deliveryDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 } as any)}</p>
                      </div>
                      <button 
                        onClick={() => handleDeleteRecord(record.id)}
                        style={{ background: 'rgba(179,128,83,0.1)', border: '1px solid rgba(179,128,83,0.2)', color: 'var(--accent-brown)', padding: '6px', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        title="Excluir Lançamento"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                 </div>

                 <div style={{ display: 'flex', gap: '12px' }}>
                   <div style={{ flex: 1, background: 'var(--main-bg)', padding: '12px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '12px', border: '1px solid var(--glass-border)' }}>
                     <div style={{ width: '32px', height: '32px', background: 'var(--brand-gradient)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Package size={16} color="#fff" />
                     </div>
                     <div>
                       <p style={{ fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--primary-dark)', letterSpacing: '0.05em' }}>Abastecido</p>
                       <p style={{ fontSize: '1.1rem', fontWeight: 900, color: 'var(--primary-dark)' }}>{bags} <small style={{ fontSize: '0.7rem', fontWeight: 700 }}>sacos</small></p>
                     </div>
                   </div>
                 </div>

                 {/* Checklist Status */}
                 <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--glass-border)', borderBottom: '1px solid var(--glass-border)', padding: '12px 0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary-dark)' }}>Condição do Cocho</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 800, color: record.has_cocho ? 'var(--primary-neon)' : 'var(--accent-brown)' }}>
                        {record.has_cocho ? <><CheckCircle2 size={14} /> Preservado</> : <><AlertCircle size={14} /> Danificado</>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary-dark)' }}>Sobrou sal anterior?</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 800, color: record.had_salt ? 'var(--primary-neon)' : 'var(--support-green-light)' }}>
                        {record.had_salt ? <><CheckSquare size={14} /> Tinha Resto</> : <><XSquare size={14} /> Zerado</>}
                      </div>
                    </div>
                 </div>

                  {/* Photos Grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                    {[
                      { url: record.cocho_before_photo_url, label: 'Cocho (Antes)' },
                      { url: record.cocho_after_photo_url, label: 'Cocho (Depois)' },
                      { url: record.reservoir_before_photo_url, label: 'Res (Antes)' },
                      { url: record.reservoir_after_photo_url, label: 'Res (Depois)' },
                      // Fallbacks for legacy records
                      { url: record.cocho_photo_url, label: 'Cocho (Foto)' },
                      { url: record.reservoir_photo_url, label: 'Res (Foto)' }
                    ].filter(p => p.url).map((photo, idx) => (
                      <button 
                        key={idx}
                        onClick={() => setPhotoModal({ url: photo.url!, title: `${photo.label} - ${record.pastureInfo?.name}` })}
                        style={{ padding: '8px', border: '1px solid var(--glass-border)', background: 'var(--main-bg)', borderRadius: '8px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px', fontSize: '0.7rem', fontWeight: 800, color: 'var(--primary-dark)', cursor: 'pointer', transition: 'all 0.2s', fontFamily: 'var(--font-body)' }}
                      >
                         <Camera size={12} color="var(--primary-neon)" /> {photo.label}
                      </button>
                    ))}
                  </div>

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

      {photoModal && (
        <div className="modal-overlay" onClick={() => setPhotoModal(null)}>
          <div className="modal-box reveal" onClick={e => e.stopPropagation()} style={{ padding: 0, maxWidth: '500px', overflow: 'hidden', border: '1px solid var(--primary-neon)' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--primary-dark)' }}>
               <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--white)', fontWeight: 800, fontFamily: 'var(--font-display)', letterSpacing: '0.1em' }}>{photoModal.title}</h3>
               <button className="menu-toggle" onClick={() => setPhotoModal(null)} style={{ color: '#fff' }}><X size={20} /></button>
            </div>
            <div style={{ background: '#000', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}>
               {/* eslint-disable-next-line @next/next/no-img-element */}
               <img src={photoModal.url} alt="Evidência" style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain' }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DistributionHistory;
