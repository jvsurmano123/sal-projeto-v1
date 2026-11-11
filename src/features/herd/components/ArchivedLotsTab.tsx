import React from 'react';
import { Archive, ArchiveRestore } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import type { Lot } from '@/types';

type ArchivedLot = Lot & { pastures?: { name?: string } | null };

interface ArchivedLotsTabProps {
  lots: ArchivedLot[];
  isAdmin: boolean;
  restoringId: string | null;
  onRestore: (lot: ArchivedLot) => void;
}

function formatarData(iso?: string | null): string {
  if (!iso) return '—';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '—';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

/** Lotes excluídos que tinham histórico: fora das listas, mas preservados. */
export const ArchivedLotsTab: React.FC<ArchivedLotsTabProps> = ({ lots, isAdmin, restoringId, onRestore }) => (
  <Card>
    <CardContent className="p-0">
      <div className="px-5 py-4 border-b border-border">
        <h3 className="text-xs font-extrabold uppercase tracking-[1.5px] text-card-foreground">
          Lotes arquivados
        </h3>
        <p className="text-xs text-muted-foreground mt-1">
          Lotes excluídos que tinham histórico. Eles não aparecem nas listas, mas as distribuições,
          mortes e nascimentos continuam nos relatórios.
        </p>
      </div>

      {lots.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground">
          <Archive size={40} className="mx-auto mb-4 opacity-20" />
          <p className="text-sm">Nenhum lote arquivado.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="font-bold pl-5">Lote</TableHead>
                <TableHead className="font-bold">Pasto</TableHead>
                <TableHead className="font-bold">Arquivado em</TableHead>
                <TableHead className="font-bold">Motivo</TableHead>
                {isAdmin && <TableHead className="w-32 pr-3"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {lots.map((lot) => (
                <TableRow key={lot.id}>
                  <TableCell className="font-semibold text-sm py-3 pl-5">{lot.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground py-3">{lot.pastures?.name || '—'}</TableCell>
                  <TableCell className="text-sm text-muted-foreground py-3">{formatarData(lot.arquivado_em)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground py-3">{lot.motivo_arquivamento || '—'}</TableCell>
                  {isAdmin && (
                    <TableCell className="py-3 pr-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onRestore(lot)}
                        disabled={restoringId === lot.id}
                        className="rounded-none border-border text-foreground bg-transparent hover:bg-secondary"
                      >
                        <ArchiveRestore size={14} className="mr-1.5" />
                        {restoringId === lot.id ? 'Desarquivando...' : 'Desarquivar'}
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </CardContent>
  </Card>
);
