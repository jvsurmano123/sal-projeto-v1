// Reports feature — barrel exports
export { ReportsPage } from './components/ReportsPage';
export { DistributionTable } from './components/DistributionTable';
export { DistributionCard } from './components/DistributionCard';
export { DistributionFilters } from './components/DistributionFilters';
export { ExportPanel } from './components/ExportPanel';
export { StatCards } from './components/StatCards';
export { PastureStatus } from './components/PastureStatus';
export { useReports } from './hooks/useReports';
export { useDistributionExport } from './hooks/useDistributionExport';
// `exportService` NÃO é reexportado aqui de propósito: importa jsPDF/exceljs (~1,5 MB) e
// arrastaria essas bibliotecas para o bundle inicial (issue #8). Use import() dinâmico.
