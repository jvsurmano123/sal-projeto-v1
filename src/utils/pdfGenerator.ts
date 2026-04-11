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
  
  // Header com logo e gradiente
  doc.setFillColor(40, 59, 47); // Verde Escuro
  doc.rect(0, 0, pageWidth, 45, 'F');
  
  // Logo (simulada - em produção, usar imagem real)
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(118, 171, 61); // Verde Neon
  doc.text('MÁXIMA', 14, 20);
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text('AGRONEGÓCIOS', 14, 27);
  
  // Título do documento
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('RELATÓRIO DE DISTRIBUIÇÃO', pageWidth / 2, 20, { align: 'center' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Controle de Carga e Checklist Operacional', pageWidth / 2, 28, { align: 'center' });
  
  // Data e hora de geração
  doc.setFontSize(8);
  doc.setTextColor(200, 200, 200);
  const now = new Date();
  doc.text(`Gerado em: ${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR')}`, pageWidth - 14, 38, { align: 'right' });
  
  // Informações principais em cards
  let yPos = 55;
  
  // Card 1: Informações da Fazenda
  doc.setFillColor(244, 246, 243);
  doc.roundedRect(14, yPos, (pageWidth - 32) / 2 - 2, 32, 3, 3, 'F');
  
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(118, 171, 61);
  doc.text('PROPRIEDADE', 18, yPos + 6);
  
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(40, 59, 47);
  doc.text(data.farmName, 18, yPos + 14);
  
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text(`Retiro: ${data.retiroName}`, 18, yPos + 21);
  doc.text(`Viagem: ${data.route.trip_number}`, 18, yPos + 27);
  
  // Card 2: Informações da Distribuição
  doc.setFillColor(244, 246, 243);
  doc.roundedRect(pageWidth / 2 + 2, yPos, (pageWidth - 32) / 2 - 2, 32, 3, 3, 'F');
  
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(118, 171, 61);
  doc.text('PROGRAMAÇÃO', pageWidth / 2 + 6, yPos + 6);
  
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(40, 59, 47);
  doc.text(data.scheduleDate, pageWidth / 2 + 6, yPos + 14);
  
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text(`Responsável: ${data.responsibleName}`, pageWidth / 2 + 6, yPos + 21);
  doc.text(`Capacidade: ${data.truckCapacity} kg`, pageWidth / 2 + 6, yPos + 27);
  
  yPos += 40;
  
  // Resumo da carga
  doc.setFillColor(118, 171, 61);
  doc.roundedRect(14, yPos, pageWidth - 28, 18, 3, 3, 'F');
  
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('CARGA TOTAL DA VIAGEM', 18, yPos + 7);
  
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(`${data.route.total_weight_kg.toFixed(0)} KG`, 18, yPos + 14);
  
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text(`(${data.route.total_bags} sacos)`, 55, yPos + 14);
  
  doc.setFontSize(9);
  doc.text(`${data.route.stops.length} paradas programadas`, pageWidth - 18, yPos + 11, { align: 'right' });
  
  yPos += 26;
  
  // Linha divisória
  doc.setDrawColor(118, 171, 61);
  doc.setLineWidth(0.5);
  doc.line(14, yPos, pageWidth - 14, yPos);
  
  yPos += 8;
  
  // Para cada parada
  data.route.stops.forEach((stop, index) => {
    // Verifica se precisa de nova página
    if (yPos > pageHeight - 80) {
      doc.addPage();
      yPos = 20;
      
      // Repetir header simplificado
      doc.setFillColor(40, 59, 47);
      doc.rect(0, 0, pageWidth, 15, 'F');
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text(`${data.farmName} - ${data.retiroName} - Viagem ${data.route.trip_number}`, pageWidth / 2, 10, { align: 'center' });
      
      yPos = 25;
    }
    
    // Cabeçalho da parada com número
    doc.setFillColor(40, 59, 47);
    doc.roundedRect(14, yPos, pageWidth - 28, 12, 2, 2, 'F');
    
    // Número da parada em círculo
    doc.setFillColor(118, 171, 61);
    doc.circle(20, yPos + 6, 4, 'F');
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text(stop.order_sequence.toString(), 20, yPos + 7.5, { align: 'center' });
    
    // Nome do pasto
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(stop.pasture_name, 28, yPos + 8);
    
    yPos += 16;
    
    // Informações do lote em grid
    doc.setFillColor(244, 246, 243);
    doc.roundedRect(14, yPos, pageWidth - 28, 20, 2, 2, 'F');
    
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(118, 171, 61);
    doc.text('LOTE', 18, yPos + 5);
    doc.text('ANIMAIS', 70, yPos + 5);
    doc.text('QUANTIDADE', 120, yPos + 5);
    doc.text('SACOS', 170, yPos + 5);
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(40, 59, 47);
    doc.text(stop.lot_name, 18, yPos + 13);
    doc.text(`${stop.animal_count} cab`, 70, yPos + 13);
    doc.text(`${stop.planned_amount_kg.toFixed(0)} kg`, 120, yPos + 13);
    
    doc.setFontSize(12);
    doc.setTextColor(179, 128, 83);
    doc.text(stop.bags_needed.toString(), 170, yPos + 13);
    
    yPos += 24;
    
    // Checklist
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(40, 59, 47);
    doc.text('CHECKLIST DE VERIFICAÇÃO', 18, yPos);
    
    yPos += 6;
    
    // Checkboxes
    const checkboxes = [
      'Qualidade do cocho: (  ) BOA   (  ) RUIM',
      'Tem reservatório: (  ) SIM   (  ) NÃO',
      'Sacos no reservatório (antes): _______ sacos',
      'Sacos colocados no RESERVATÓRIO: _______ sacos',
      'Sacos colocados no COCHO: _______ sacos'
    ];
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    
    checkboxes.forEach((item) => {
      // Checkbox
      doc.setDrawColor(118, 171, 61);
      doc.setLineWidth(0.3);
      doc.rect(18, yPos - 3, 4, 4);
      
      doc.setTextColor(60, 60, 60);
      doc.text(item, 24, yPos);
      yPos += 6;
    });
    
    yPos += 2;
    
    // Hora de entrega
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(40, 59, 47);
    doc.text('Hora da entrega: ____:____', 18, yPos);
    
    yPos += 8;
    
    // Observações
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(118, 171, 61);
    doc.text('OBSERVAÇÕES:', 18, yPos);
    
    yPos += 4;
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.2);
    doc.line(18, yPos, pageWidth - 18, yPos);
    yPos += 5;
    doc.line(18, yPos, pageWidth - 18, yPos);
    yPos += 5;
    doc.line(18, yPos, pageWidth - 18, yPos);
    
    yPos += 10;
    
    // Separador entre paradas
    if (index < data.route.stops.length - 1) {
      doc.setDrawColor(220, 220, 220);
      doc.setLineWidth(0.3);
      doc.line(14, yPos, pageWidth - 14, yPos);
      yPos += 8;
    }
  });
  
  // Rodapé final
  if (yPos > pageHeight - 50) {
    doc.addPage();
    yPos = 20;
  }
  
  yPos += 10;
  
  doc.setDrawColor(118, 171, 61);
  doc.setLineWidth(0.5);
  doc.line(14, yPos, pageWidth - 14, yPos);
  
  yPos += 10;
  
  // Assinatura
  doc.setFillColor(244, 246, 243);
  doc.roundedRect(14, yPos, pageWidth - 28, 30, 2, 2, 'F');
  
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(40, 59, 47);
  doc.text('ASSINATURA DO RESPONSÁVEL', 18, yPos + 8);
  
  yPos += 18;
  doc.setDrawColor(40, 59, 47);
  doc.setLineWidth(0.3);
  doc.line(18, yPos, 100, yPos);
  
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text(data.responsibleName, 18, yPos + 4);
  
  doc.text('Data: ___/___/______', 120, yPos + 4);
  doc.text('Hora: ___:___', 160, yPos + 4);
  
  // Footer em todas as páginas
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    
    doc.setFillColor(40, 59, 47);
    doc.rect(0, pageHeight - 12, pageWidth, 12, 'F');
    
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(255, 255, 255);
    doc.text('Máxima Agronegócios | Controladoria', 14, pageHeight - 5);
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - 14, pageHeight - 5, { align: 'right' });
  }
  
  // Salvar PDF
  const fileName = `Distribuicao_${data.retiroName.replace(/\s+/g, '_')}_Viagem${data.route.trip_number}_${data.scheduleDate.replace(/\//g, '-')}.pdf`;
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