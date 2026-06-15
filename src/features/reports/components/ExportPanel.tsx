import React from 'react';
import { Button } from '../../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../../components/ui/dropdown-menu';
import { FileText, Activity, Table, ChevronDown } from 'lucide-react';

interface ExportPanelProps {
  onExportPDF: () => void;
  onExportDeviations: () => void;
  onExportExcel: () => void;
  isExporting: boolean;
  isExportingExcel: boolean;
  hasRecords: boolean;
}

export const ExportPanel: React.FC<ExportPanelProps> = ({
  onExportPDF,
  onExportDeviations,
  onExportExcel,
  isExporting,
  isExportingExcel,
  hasRecords,
}) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="min-h-11 gap-2 rounded-none" disabled={!hasRecords || isExporting || isExportingExcel}>
          {isExporting || isExportingExcel ? (
            <Activity size={16} className="animate-spin" />
          ) : (
            <FileText size={16} />
          )}
          <span>Exportar</span>
          <ChevronDown size={14} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onClick={onExportPDF} disabled={!hasRecords || isExporting}>
          <FileText size={16} className="mr-2" />
          <span>Auditoria (PDF)</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onExportDeviations} disabled={isExporting}>
          <Activity size={16} className="mr-2" />
          <span>Desvios (PDF)</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onExportExcel} disabled={!hasRecords || isExportingExcel}>
          <Table size={16} className="mr-2" />
          <span>Planilha (XLSX)</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
