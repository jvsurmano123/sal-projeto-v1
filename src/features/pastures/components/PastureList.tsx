import React, { useMemo } from 'react';
import { Layers, Search, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Link } from 'react-router-dom';
import { mapaLoteAtivoPorPasto } from '@/entities/lots/loteDoPasto';
import type { Lot, Pasture, Retiro } from '@/types';

interface PastureListProps {
  pastures: Pasture[];
  retiros: Retiro[];
  lots: Lot[];
  reservoirsByPasture: (pastureId: string) => number;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onSelectPasture: (pasture: Pasture) => void;
  totalPastures: number;
  selectedRetiro: string;
  searchQuery: string;
  onClearSearch: () => void;
}

export const PastureList: React.FC<PastureListProps> = ({
  pastures, retiros, lots, reservoirsByPasture, selectedIds, onToggleSelect,
  onSelectPasture, totalPastures, selectedRetiro, searchQuery, onClearSearch,
}) => {
  // Lote do pasto = o lote ativo (um por pasto), não o primeiro por nome
  const lotePorPasto = useMemo(() => mapaLoteAtivoPorPasto(lots), [lots]);
  const retiroPorId = useMemo(() => new Map(retiros.map((r) => [r.id, r])), [retiros]);

  if (totalPastures === 0) {
    return (
      <div className="py-12 px-6 text-center text-muted-foreground">
        <Layers size={32} className="mx-auto mb-2 opacity-40" />
        <p className="text-sm">
          {selectedRetiro ? 'Nenhum pasto neste retiro.' : (
            <>Nenhum pasto cadastrado. Use <Link to="/pastos/importacao" className="text-signal font-bold hover:underline">importação KML</Link> ou <Link to="/pastos/cadastro" className="text-signal font-bold hover:underline">cadastro manual</Link>.</>
          )}
        </p>
      </div>
    );
  }

  if (pastures.length === 0) {
    return (
      <div className="py-12 px-6 text-center text-muted-foreground">
        <Search size={32} className="mx-auto mb-2 opacity-40" />
        <p className="text-sm">Nenhum pasto corresponde à busca &quot;{searchQuery.trim()}&quot;.</p>
        <Button variant="link" size="sm" className="mt-3 text-signal font-bold" onClick={onClearSearch}>Limpar busca</Button>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10"><Checkbox checked={pastures.length > 0 && pastures.every(p => selectedIds.has(p.id))} onCheckedChange={() => pastures.forEach(p => onToggleSelect(p.id))} /></TableHead>
            <TableHead className="font-bold">Pasto</TableHead>
            <TableHead className="font-bold">Retiro</TableHead>
            <TableHead className="font-bold text-right">Área (ha)</TableHead>
            <TableHead className="font-bold">Capim</TableHead>
            <TableHead className="font-bold text-right">Cabeças</TableHead>
            <TableHead className="font-bold text-right">Cap. (UA)</TableHead>
            <TableHead className="font-bold text-right">Cochos</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pastures.map(p => {
            const retiro = retiroPorId.get(p.retiro_id);
            const lot = lotePorPasto.get(p.id);
            return (
              <TableRow key={p.id} className="cursor-pointer hover:bg-muted/50" onClick={() => onSelectPasture(p)}>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Checkbox checked={selectedIds.has(p.id)} onCheckedChange={() => onToggleSelect(p.id)} />
                </TableCell>
                <TableCell className="font-bold text-sm">
                  <div className="flex items-center gap-1.5">
                    <MapPin size={14} className="text-signal shrink-0" />
                    <span className="truncate max-w-[200px]">{p.name}</span>
                  </div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{retiro?.name || '—'}</TableCell>
                <TableCell className="text-right text-sm text-muted-foreground">{p.effective_area_pct != null ? `${p.effective_area_pct}%` : '—'}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{p.grass_type || '—'}</TableCell>
                <TableCell className="text-right">
                  {lot?.animal_count != null ? (
                    <Badge variant="secondary" className="text-xs font-bold">{lot.animal_count}</Badge>
                  ) : <span className="text-xs text-muted-foreground">—</span>}
                </TableCell>
                <TableCell className="text-right text-sm text-muted-foreground">{p.capacity || '—'}</TableCell>
                <TableCell className="text-right text-sm text-muted-foreground">{reservoirsByPasture(p.id) || 0}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};
