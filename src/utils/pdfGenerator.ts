import jsPDF from 'jspdf';
import 'jspdf-autotable';
import type { TruckRoute } from './routeCalculator';

export interface PDFChecklistData {
  farmName: string;
  retiroName: string;
  scheduleDate: string;
  responsibleName: string;
  truckCapacity: number;
  route: TruckRoute;
}

/**
 * Gera PDF de relatório de distribuição com checklist
 */
export function generateDeliveryPDF(data: PDFChecklistData): void {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  
  // Linha superior de acabamento (Preto)
  doc.setDrawColor(0);
  doc.setLineWidth(0.8);
  doc.line(14, 15, pageWidth - 14, 15);
  
  // Logo (Única parte colorida)
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(118, 171, 61); // Verde Neon
  doc.text('MÁXIMA', 14, 28);
  
  doc.setFontSize(9);
  doc.setTextColor(0); // Preto absoluto
  doc.text('AGRONEGÓCIOS', 14, 35);
  
  // Título e Metadados (Preto)
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0);
  doc.text('ROMANEIO DE CARGA - LOGÍSTICA', pageWidth - 14, 28, { align: 'right' });
  
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  const now = new Date();
  doc.text(`Emissão: ${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR')}`, pageWidth - 14, 35, { align: 'right' });
  doc.text(`Responsável: ${data.responsibleName}`, pageWidth - 14, 40, { align: 'right' });

  // Divisor Principal
  doc.setLineWidth(0.2);
  doc.line(14, 45, pageWidth - 14, 45);

  // Bloco de Informações da Viagem
  let yPos = 55;
  
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('DADOS DA OPERAÇÃO', 14, yPos);
  
  yPos += 5;
  doc.line(14, yPos, pageWidth - 14, yPos);
  
  yPos += 8;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(`PROPRIEDADE:`, 14, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(data.farmName.toUpperCase(), 45, yPos);
  
  doc.setFont('helvetica', 'bold');
  doc.text(`DATA PROGRAMADA:`, pageWidth / 2, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(data.scheduleDate, pageWidth / 2 + 40, yPos);
  
  yPos += 6;
  doc.setFont('helvetica', 'bold');
  doc.text(`RETIRO:`, 14, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(data.retiroName, 45, yPos);
  
  doc.setFont('helvetica', 'bold');
  doc.text(`VIAGEM COMPARTIMENTADA:`, pageWidth / 2, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(`${data.route.trip_number}`, pageWidth / 2 + 50, yPos);

  yPos += 12;
  
  // Resumo de Carga (Strict B&W com borda)
  doc.setLineWidth(0.5);
  doc.rect(14, yPos, pageWidth - 28, 15);
  
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('RESUMO DE CARGA TOTAL:', 20, yPos + 9);
  
  doc.setFontSize(14);
  doc.text(`${data.route.total_weight_kg.toFixed(0)} KG`, 68, yPos + 10);
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`|  ${data.route.total_bags} SACOS`, 98, yPos + 9.5);
  doc.text(`|  ${data.route.stops.length} PARADAS`, 133, yPos + 9.5);
  
  yPos += 25;
  
  // Tabela de Paradas
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('ORDEM DE DISTRIBUIÇÃO E CHECKLIST', 14, yPos);
  yPos += 4;

  data.route.stops.forEach((stop) => {
    if (yPos > pageHeight - 60) {
      doc.addPage();
      yPos = 20;
    }
    
    // Header da Parada (Apenas linha e texto preto)
    doc.setLineWidth(0.3);
    doc.line(14, yPos, pageWidth - 14, yPos);
    
    yPos += 6;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text(`${stop.order_sequence}. PASTO: ${stop.pasture_name}`, 18, yPos);
    doc.text(`LOTE: ${stop.lot_name}`, pageWidth / 2, yPos);
    doc.text(`${stop.bags_needed} SACOS`, pageWidth - 18, yPos, { align: 'right' });
    
    yPos += 8;
    
    // Checklist Linear
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    
    const items = [
      `[ ] Teve cocho?`,
      `[ ] Com Sal?`,
      `Hora: ____:____`,
      `Cocho: ______ sc`,
      `Reserv: ______ sc`
    ];
    
    let xOffset = 18;
    const spacing = (pageWidth - 28) / 5;
    items.forEach(item => {
      doc.text(item, xOffset, yPos);
      xOffset += spacing;
    });
    
    yPos += 6;
    doc.setFontSize(7);
    doc.text('Obs:', 18, yPos);
    doc.line(25, yPos + 1, pageWidth - 18, yPos + 1);
    
    yPos += 12;
  });
  
  // Assinaturas no Rodapé
  yPos = pageHeight - 45;
  doc.setLineWidth(0.2);
  doc.line(14, yPos, pageWidth - 14, yPos);
  
  yPos += 10;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('TERMO DE RESPONSABILIDADE E CONFERÊNCIA', 14, yPos);
  
  yPos += 15;
  doc.line(14, yPos, 80, yPos);
  doc.line(pageWidth - 80, yPos, pageWidth - 14, yPos);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('ASSINATURA DO OPERADOR', 14, yPos + 4);
  doc.text('CONFERÊNCIA (VISTO)', pageWidth - 14, yPos + 4, { align: 'right' });
  
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(0);
    doc.text(`Máxima Agronegócios - Sistema de Inteligência Logística  |  Página ${i} de ${totalPages}`, pageWidth / 2, pageHeight - 8, { align: 'center' });
  }
  
  const fileName = `ROMANEIO_${data.retiroName.replace(/\s+/g, '_')}_V${data.route.trip_number}.pdf`;
  doc.save(fileName);
}

/**
 * Gera PDF consolidado com todas as viagens de um retiro
 */
export function generateConsolidatedPDF(
  farmName: string,
  retiroName: string,
  routes: TruckRoute[],
  scheduleDate: string,
  responsibleName: string,
  truckCapacity: number
): void {
  routes.forEach(route => {
    generateDeliveryPDF({
      farmName,
      retiroName,
      scheduleDate,
      responsibleName,
      truckCapacity,
      route
    });
  });
}