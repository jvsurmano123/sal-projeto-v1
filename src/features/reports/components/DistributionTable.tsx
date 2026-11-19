import React, { useState } from 'react';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Checkbox } from '../../../components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../../components/ui/alert-dialog';
import { Trash2, CheckCircle2, AlertCircle, Warehouse, MapPin } from 'lucide-react';
import { PESO_SACO_PADRAO_KG, sacosDaEntrega } from '../utils/sacos';

interface DistributionTableProps {
  records: any[];
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  isAdmin: boolean;
  /** Peso do saco da fazenda: só estima os sacos de registros antigos sem sacos gravados. */
  bagWeight?: number;
}

export const DistributionTable: React.FC<DistributionTableProps> = ({
  records,
  selectedIds,
  onToggle,
  onDelete,
  isAdmin,
  bagWeight = PESO_SACO_PADRAO_KG,
}) => {
  const [deleteId, setDeleteId] = useState<string | null>(null);

  return (
    <>
      <div className="rounded-none border border-border/40 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              {isAdmin && <TableHead className="w-10" />}
              <TableHead className="font-bold">Data</TableHead>
              <TableHead className="font-bold">Pasto</TableHead>
              <TableHead className="font-bold">Retiro</TableHead>
              <TableHead className="font-bold text-right">Sacos</TableHead>
              <TableHead className="font-bold">Qualidade</TableHead>
              <TableHead className="font-bold">Reservatório</TableHead>
              <TableHead className="font-bold text-center">Localização</TableHead>
              {isAdmin && <TableHead className="w-10" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.map((record) => {
              const deliveryDate = new Date(record.delivery_date);
              const isSelected = selectedIds.has(record.id);

              return (
                <TableRow key={record.id} className={isSelected ? 'bg-primary/5' : ''}>
                  {isAdmin && (
                    <TableCell>
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => onToggle(record.id)}
                        className="h-4 w-4"
                      />
                    </TableCell>
                  )}
                  <TableCell className="font-semibold">
                    <div>{deliveryDate.toLocaleDateString()}</div>
                    <div className="text-xs text-muted-foreground">
                      {deliveryDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </TableCell>
                  <TableCell className="font-bold text-foreground">
                    {record.pastureInfo?.name || 'N/A'}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {record.retiroInfo?.name || 'N/A'}
                  </TableCell>
                  <TableCell className="text-right font-bold" data-testid="sacos-da-entrega">
                    {sacosDaEntrega(record, bagWeight)}
                    {record.has_reservoir && (
                      <div className="text-xs font-normal text-muted-foreground">
                        cocho {record.cocho_bags_added || 0} + reserv. {record.reservoir_bags_added || 0}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {record.cocho_quality === 'good' ? (
                      <Badge variant="secondary" className="bg-signal/10 text-signal gap-1">
                        <CheckCircle2 size={12} /> BOA
                      </Badge>
                    ) : record.cocho_quality === 'bad' ? (
                      <Badge variant="secondary" className="bg-muted/10 text-muted-foreground gap-1">
                        <AlertCircle size={12} /> RUIM
                      </Badge>
                    ) : (
                      <Badge variant="outline">N/A</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {record.has_reservoir ? (
                      <Badge variant="secondary" className="bg-signal/10 text-signal gap-1">
                        <Warehouse size={12} /> SIM
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">Não</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    {record.latitude && record.longitude ? (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${record.latitude},${record.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-none bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/20 transition-colors no-underline"
                      >
                        <MapPin size={12} /> Mapa
                      </a>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  {isAdmin && (
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-muted-foreground hover:bg-muted/10"
                        onClick={() => setDeleteId(record.id)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Lançamento?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este lançamento permanentemente? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { if (deleteId) onDelete(deleteId); setDeleteId(null); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
