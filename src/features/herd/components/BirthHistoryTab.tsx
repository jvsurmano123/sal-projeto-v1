import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ChevronDown, ChevronRight, Trash2, BarChart3, Calendar } from 'lucide-react';
import { CowIcon } from '@/components/icons/CowIcon';
import { lerDiaLocal } from '../utils/dataLocal';
import type { BirthRecord, BirthMonthSummary } from '@/types';

interface BirthHistoryTabProps {
  births: BirthRecord[];
  birthMonths: BirthMonthSummary[];
  totalBirths: number;
  loading: boolean;
  onRevert: (id: string) => void;
  isOffline: boolean;
  /** Lista de pastos para mostrar nome em vez de ID */
  pastures?: { id: string; name: string }[];
}

// birth_date é AAAA-MM-DD: lido em UTC mostraria o dia anterior no Brasil
const formatDate = (dateStr: string) => {
  const d = lerDiaLocal(dateStr) ?? new Date(dateStr);
  return d.toLocaleDateString('pt-BR');
};

export const BirthHistoryTab: React.FC<BirthHistoryTabProps> = ({
  births,
  birthMonths,
  totalBirths,
  loading,
  onRevert,
  isOffline,
  pastures = [],
}) => {
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set());

  const toggleMonth = (monthKey: string) => {
    setExpandedMonths((prev) => {
      const next = new Set(prev);
      if (next.has(monthKey)) {
        next.delete(monthKey);
      } else {
        next.add(monthKey);
      }
      return next;
    });
  };

  const monthlyAverage = birthMonths.length > 0
    ? Math.round(totalBirths / birthMonths.filter(m => m.total > 0).length)
    : 0;

  const bestMonth = birthMonths.reduce(
    (best, m) => (m.total > (best?.total || 0) ? m : best),
    birthMonths[0]
  );

  if (loading) {
    return (
      <Card className="border-border bg-card">
        <CardContent className="p-0">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-xs font-extrabold uppercase tracking-[1.5px] text-card-foreground">
              Histórico de Nascimentos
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
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border bg-card">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-none bg-signal/10 flex items-center justify-center">
                <CowIcon size={20} className="text-signal" />
              </div>
              <div>
                <p className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-muted-foreground">
                  Total de Nascimentos
                </p>
                <p className="text-2xl font-bold text-foreground">{totalBirths}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-none bg-signal/10 flex items-center justify-center">
                <BarChart3 size={20} className="text-signal" />
              </div>
              <div>
                <p className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-muted-foreground">
                  Média Mensal
                </p>
                <p className="text-2xl font-bold text-foreground">{monthlyAverage}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-none bg-signal/10 flex items-center justify-center">
                <Calendar size={20} className="text-signal" />
              </div>
              <div>
                <p className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-muted-foreground">
                  Maior Mês
                </p>
                <p className="text-2xl font-bold text-foreground">
                  {bestMonth ? `${bestMonth.monthLabel} (${bestMonth.total})` : '—'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Offline Badge */}
      {isOffline && (
        <Badge variant="secondary" className="rounded-[3px]">
          Modo offline — dados podem estar desatualizados
        </Badge>
      )}

      {/* Monthly Breakdown */}
      <Card className="border-border bg-card">
        <CardContent className="p-0">
          <div className="px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2">
              <CowIcon size={16} className="text-signal" />
              <h3 className="text-xs font-extrabold uppercase tracking-[1.5px] text-card-foreground">
                Histórico de Nascimentos
              </h3>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Detalhamento mensal dos nascimentos registrados
            </p>
          </div>

          {births.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground">
              <CowIcon size={40} className="mx-auto mb-4 opacity-20" />
              <p className="text-sm">Nenhum nascimento registrado.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {birthMonths.map((month) => {
                const monthKey = `${month.year}-${month.month}`;
                const isExpanded = expandedMonths.has(monthKey);

                return (
                  <div key={monthKey}>
                    {/* Month Header */}
                    <button
                      onClick={() => toggleMonth(monthKey)}
                      className="w-full flex items-center justify-between px-5 py-3 hover:bg-muted/50 transition-colors text-left"
                    >
                      <div className="flex items-center gap-3">
                        {isExpanded ? (
                          <ChevronDown size={16} className="text-muted-foreground" />
                        ) : (
                          <ChevronRight size={16} className="text-muted-foreground" />
                        )}
                        <span className="text-sm font-semibold text-foreground">
                          {month.monthLabel}
                        </span>
                      </div>
                      <Badge variant="secondary" className="font-bold rounded-[3px]">
                        {month.total} {month.total === 1 ? 'nascimento' : 'nascimentos'}
                      </Badge>
                    </button>

                    {/* Month Records */}
                    {isExpanded && month.records.length > 0 && (
                      <div className="overflow-x-auto border-t border-border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="font-bold pl-8">Data</TableHead>
                              <TableHead className="font-bold text-right w-20">Qtd</TableHead>
                              <TableHead className="font-bold">Detalhes</TableHead>
                              <TableHead className="font-bold">Pasto</TableHead>
                              <TableHead className="font-bold">Observações</TableHead>
                              <TableHead className="w-16 pr-3"></TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {month.records.map((record) => (
                              <TableRow key={record.id} className="hover:bg-muted/50">
                                <TableCell className="text-sm font-semibold py-3 pl-8">
                                  {formatDate(record.birth_date)}
                                </TableCell>
                                <TableCell className="text-right py-3">
                                  <span className="text-sm font-bold text-signal">{record.quantity}</span>
                                </TableCell>
                                <TableCell className="text-sm text-muted-foreground py-3">
                                  {record.details && record.details.length > 0
                                    ? record.details.map((d, i) => (
                                        <span key={i} className="inline-block mr-2">
                                          {d.quantity}x {d.sex === 'macho' ? 'M' : 'F'}
                                        </span>
                                      ))
                                    : '—'}
                                </TableCell>
                                <TableCell className="text-sm text-muted-foreground py-3">
                                  {record.pasture_id
                                    ? (pastures.find(p => p.id === record.pasture_id)?.name || record.pasture_id.slice(0, 8) + '...')
                                    : '—'}
                                </TableCell>
                                <TableCell className="text-sm text-muted-foreground py-3">
                                  {record.notes || '—'}
                                </TableCell>
                                <TableCell className="py-3 pr-3">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-destructive"
                                    onClick={() => {
                                      if (confirm('Tem certeza que deseja reverter este nascimento?')) {
                                        onRevert(record.id);
                                      }
                                    }}
                                  >
                                    <Trash2 size={14} />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}

                    {/* Empty month */}
                    {isExpanded && month.records.length === 0 && (
                      <div className="px-8 py-4 text-sm text-muted-foreground border-t border-border">
                        Nenhum registro neste mês.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
