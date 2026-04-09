import jsPDF from 'jspdf';
import 'jspdf-autotable';
import type { DeliveryPlan, TruckRoute } from './routeCalculator';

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
  
  // Cabeçalho
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('RELATÓRIO DE DISTRIBUIÇÃO DE SAL', pageWidth / 2, 20, { align: 'center' });
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Fazenda: ${data.farmName}`, 14, 35);
  doc.text(`Retiro: ${data.retiroName}`, 14, 42);
  doc.text(`Data: ${data.scheduleDate}`, 14, 49);
  doc.text(`Responsável: ${data.responsibleName}`, 14, 56);
  doc.text(`Viagem: ${data.route.trip_number}`, 14, 63);
  doc.text(`Capacidade do Caminhão: ${data.truckCapacity} kg`, 14, 70);
  
  doc.setFont('helvetica', 'bold');
  doc.text(`Carga Total: ${data.route.total_weight_kg.toFixed(0)} kg (${data.route.total_bags} sacos)`, 14, 77);
  
  // Linha separadora
  doc.setDrawColor(118, 171, 61);
  doc.setLineWidth(0.5);
  doc.line(14, 82, pageWidth - 14, 82);
  
  let yPosition = 90;
  
  // Para cada parada
  data.route.stops.forEach((stop) => {
    // Verifica se precisa de nova página
    if (yPosition > 250) {
      doc.addPage();
      yPosition = 20;
    }
    
    // Cabeçalho da parada
    doc.setFillColor(240, 240, 240);
    doc.rect(14, yPosition, pageWidth - 28, 8, 'F');
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`PARADA ${stop.order_sequence}: ${stop.pasture_name}`, 16, yPosition + 5.5);
    
    yPosition += 12;
    
    // Informações do lote
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Lote: ${stop.lot_name}`, 16, yPosition);
    doc.text(`Animais: ${stop.animal_count} cabeças`, 16, yPosition + 6);
    doc.text(`Quantidade Planejada: ${stop.planned_amount_kg.toFixed(0)} kg (${stop.bags_needed} sacos)`, 16, yPosition + 12);
    
    yPosition += 20;
    
    // Checklist
    doc.setFont('helvetica', 'bold');
    doc.text('CHECKLIST:', 16, yPosition);
    yPosition += 6;
    
    doc.setFont('helvetica', 'normal');
    
    // Checkbox - Tem cocho?
    doc.rect(16, yPosition - 3, 4, 4);
    doc.text('Pasto tem cocho?', 22, yPosition);
    doc.text('SIM [  ]   NÃO [  ]', 80, yPosition);
    yPosition += 7;
    
    // Checkbox - Tinha sal no cocho?
    doc.rect(16, yPosition - 3, 4, 4);
    doc.text('Tinha sal no cocho quando passou?', 22, yPosition);
    doc.text('SIM [  ]   NÃO [  ]', 80, yPosition);
    yPosition += 7;
    
    // Campo - Sacos no reservatório
    doc.text('Quantos sacos tinha no reservatório: _________ sacos', 16, yPosition);
    yPosition += 7;
    
    // Campo - Quantidade colocada no cocho
    doc.setFont('helvetica', 'bold');
    doc.text('Quantidade colocada no COCHO: _________ sacos', 16, yPosition);
    yPosition += 7;
    
    // Campo - Quantidade colocada no reservatório
    doc.text('Quantidade colocada no RESERVATÓRIO: _________ sacos', 16, yPosition);
    yPosition += 7;
    
    // Hora de entrega
    doc.setFont('helvetica', 'normal');
    doc.text('Hora da entrega: ___:___', 16, yPosition);
    yPosition += 10;
    
    // Observações
    doc.setFont('helvetica', 'bold');
    doc.text('Observações:', 16, yPosition);
    yPosition += 6;
    doc.setFont('helvetica', 'normal');
    doc.line(16, yPosition, pageWidth - 14, yPosition);
    yPosition += 6;
    doc.line(16, yPosition, pageWidth - 14, yPosition);
    yPosition += 6;
    doc.line(16, yPosition, pageWidth - 14, yPosition);
    
    yPosition += 12;
  });
  
  // Rodapé final
  if (yPosition > 240) {
    doc.addPage();
    yPosition = 20;
  }
  
  doc.setDrawColor(118, 171, 61);
  doc.setLineWidth(0.5);
  doc.line(14, yPosition, pageWidth - 14, yPosition);
  yPosition += 10;
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('ASSINATURA DO RESPONSÁVEL:', 14, yPosition);
  yPosition += 15;
  doc.line(14, yPosition, 100, yPosition);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(data.responsibleName, 14, yPosition + 4);
  
  // Data e hora
  doc.text(`Data: ___/___/______  Hora: ___:___`, 120, yPosition + 4);
  
  // Salvar PDF
  const fileName = `Distribuicao_${data.retiroName}_Viagem${data.route.trip_number}_${data.scheduleDate.replace(/\//g, '-')}.pdf`;
  doc.save(fileName);
}

/**
 * Gera PDF consolidado com todas as viagens de um retiro
 */
export function generateConsolidatedPDF(
  farmName: string,
  plan: DeliveryPlan,
  scheduleDate: string,
  responsibleName: string,
  truckCapacity: number
): void {
  plan.routes.forEach(route => {
    generateDeliveryPDF({
      farmName,
      retiroName: plan.retiro_name,
      scheduleDate,
      responsibleName,
      truckCapacity,
      route
    });
  });
}
