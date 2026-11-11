import React, { useState } from 'react';
import { Archive, ArchiveRestore } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { animaisAoArquivar } from '@/entities/lots/arquivamento';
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

function rotuloAnimais(n: number): string {
  return n === 1 ? 'animal' : 'animais';
}

/** Lotes excluídos que tinham histórico ou animais: fora das listas, mas preservados. */
export const ArchivedLotsTab: React.FC<ArchivedLotsTabProps> = ({ lots, isAdmin, restoringId, onRestore }) => {
  // Desarquivar um lote que volta com animais pede confirmação
  const [paraConfirmar, setParaConfirmar] = useState<ArchivedLot | null>(null);
  const animaisParaConfirmar = animaisAoArquivar(paraConfirmar);

  const pedirDesarquivamento = (lot: ArchivedLot) => {
    if (animaisAoArquivar(lot) > 0) setParaConfirmar(lot);
    else onRestore(lot);
  };

  const confirmarDesarquivamento = () => {
    if (!paraConfirmar) return;
    const lot = paraConfirmar;
    setParaConfirmar(null);
    onRestore(lot);
  };

  return (
    <Card>
      <CardContent className="p-0">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="text-xs font-extrabold uppercase tracking-[1.5px] text-card-foreground">
            Lotes arquivados
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            Lotes excluídos que tinham histórico ou animais. Eles não aparecem nas listas, mas as
            distribuições, mortes e nascimentos continuam nos relatórios. Os animais zerados ao
            arquivar voltam se o lote for desarquivado.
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
                  <TableHead className="font-bold text-right">Animais zerados</TableHead>
                  <TableHead className="font-bold">Arquivado em</TableHead>
                  <TableHead className="font-bold">Motivo</TableHead>
                  {isAdmin && <TableHead className="w-32 pr-3"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {lots.map((lot) => {
                  const animais = animaisAoArquivar(lot);
                  return (
                    <TableRow key={lot.id}>
                      <TableCell className="font-semibold text-sm py-3 pl-5">{lot.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground py-3">{lot.pastures?.name || '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground py-3 text-right">{animais > 0 ? animais : '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground py-3">{formatarData(lot.arquivado_em)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground py-3">{lot.motivo_arquivamento || '—'}</TableCell>
                      {isAdmin && (
                        <TableCell className="py-3 pr-3 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => pedirDesarquivamento(lot)}
                            disabled={restoringId === lot.id}
                            className="rounded-none border-border text-foreground bg-transparent hover:bg-secondary"
                          >
                            <ArchiveRestore size={14} className="mr-1.5" />
                            {restoringId === lot.id ? 'Desarquivando...' : 'Desarquivar'}
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <AlertDialog open={!!paraConfirmar} onOpenChange={(open) => { if (!open) setParaConfirmar(null); }}>
        <AlertDialogContent className="bg-card border border-border rounded-none">
          {paraConfirmar && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle className="text-card-foreground text-lg font-bold">
                  Desarquivar o lote {paraConfirmar.name}?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-muted-foreground">
                  O lote volta para as listas com {animaisParaConfirmar} {rotuloAnimais(animaisParaConfirmar)}, o
                  número que tinha quando foi arquivado. Se esses animais já estão em outro lote, eles
                  passam a contar duas vezes no rebanho.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setParaConfirmar(null)}
                  className="bg-transparent border-border text-card-foreground rounded-none hover:bg-secondary"
                >
                  Cancelar
                </Button>
                <Button onClick={confirmarDesarquivamento} className="rounded-none">
                  Desarquivar com {animaisParaConfirmar} {rotuloAnimais(animaisParaConfirmar)}
                </Button>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};
