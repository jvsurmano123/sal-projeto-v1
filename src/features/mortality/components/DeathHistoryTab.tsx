import React from 'react';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Skull, Trash2, History, AlertTriangle } from 'lucide-react';
import type { DeathRecord, Profile } from '@/types';
import { DEATH_CAUSE_LABELS } from '@/types';
import { lerDiaLocal } from '@/features/herd/utils/dataLocal';

interface DeathHistoryTabProps {
  deaths: DeathRecord[];
  loading: boolean;
  error?: string | null;
  profile: Profile | null;
  onRevert: (deathId: string) => Promise<boolean>;
  isSubmitting: boolean;
}

export const DeathHistoryTab: React.FC<DeathHistoryTabProps> = ({
  deaths,
  loading,
  error,
  profile,
  onRevert,
  isSubmitting,
}) => {
  const isAdmin = profile?.role === 'admin';

  // death_date é AAAA-MM-DD: lido em UTC mostraria o dia anterior no Brasil
  const formatDate = (dateStr: string) => {
    const d = lerDiaLocal(dateStr) ?? new Date(dateStr);
    return d.toLocaleDateString('pt-BR');
  };

  if (error) {
    return (
      <Card className="border-destructive/40 bg-card">
        <CardContent className="p-0">
          <div className="px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2">
              <Skull size={16} className="text-destructive" />
              <h3 className="text-xs font-extrabold uppercase tracking-[1.5px] text-card-foreground">
                Histórico de Mortes
              </h3>
            </div>
          </div>
          <div className="py-12 text-center">
            <AlertTriangle size={40} className="mx-auto mb-4 text-destructive/60" />
            <p className="text-sm text-destructive font-semibold">{error}</p>
            <p className="text-xs text-muted-foreground mt-2">Tente recarregar a página.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-0">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-xs font-extrabold uppercase tracking-[1.5px] text-card-foreground">
              Histórico de Mortes
            </h3>
          </div>
          <div className="p-6 space-y-4">
            <Skeleton className="h-8 w-full rounded-none" />
            <Skeleton className="h-8 w-full rounded-none" />
            <Skeleton className="h-8 w-full rounded-none" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <div className="px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Skull size={16} className="text-destructive" />
            <h3 className="text-xs font-extrabold uppercase tracking-[1.5px] text-card-foreground">
              Histórico de Mortes
            </h3>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Registro de baixas de animais por lote
          </p>
        </div>

        {deaths.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground">
            <History size={40} className="mx-auto mb-4 opacity-20" />
            <p className="text-sm">Nenhuma morte registrada.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="font-bold">Data</TableHead>
                  <TableHead className="font-bold">Lote</TableHead>
                  <TableHead className="font-bold text-right w-20">Qtd</TableHead>
                  <TableHead className="font-bold">Causa</TableHead>
                  <TableHead className="font-bold">Registrado por</TableHead>
                  {isAdmin && <TableHead className="w-16 pr-3"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {deaths.map((death) => (
                  <TableRow key={death.id} className="hover:bg-muted/50">
                    <TableCell className="text-sm font-semibold py-3 pl-5">
                      {formatDate(death.death_date)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground py-3">
                      {death.lots?.name || '—'}
                    </TableCell>
                    <TableCell className="text-right py-3">
                      <span className="text-sm font-bold text-destructive">{death.quantity}</span>
                    </TableCell>
                    <TableCell className="text-sm py-3">
                      <div>
                        <span>{DEATH_CAUSE_LABELS[death.cause as keyof typeof DEATH_CAUSE_LABELS] || death.cause}</span>
                        {death.cause_details && (
                          <span className="text-xs text-muted-foreground block">{death.cause_details}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground py-3">
                      <span>{death.registered_by_name}</span>
                      {death.envio && (
                        <span
                          className={`ml-2 inline-block rounded-[3px] px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide border ${
                            death.envio === 'problema'
                              ? 'border-destructive/40 text-destructive'
                              : 'border-border text-muted-foreground'
                          }`}
                        >
                          {death.envio === 'problema' ? 'Com problema' : 'Não enviada'}
                        </span>
                      )}
                    </TableCell>
                    {isAdmin && (
                      <TableCell className="py-3 pr-3">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          disabled={isSubmitting}
                          aria-label={death.envio ? 'Descartar morte pendente' : 'Reverter morte'}
                          onClick={async () => {
                            const msg = death.envio
                              ? 'Esta morte ainda não foi enviada. Descartar? Os animais voltam ao lote e nada será enviado.'
                              : 'Tem certeza que deseja reverter esta morte? Os animais serão devolvidos ao lote.';
                            if (confirm(msg)) {
                              await onRevert(death.id);
                            }
                          }}
                        >
                          <Trash2 size={14} />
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
};
