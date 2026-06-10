import React from 'react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Retiro } from '@/types';

interface PastureFiltersProps {
  retiros: Retiro[];
  selectedRetiro: string;
  onRetiroChange: (id: string) => void;
  search: string;
  onSearchChange: (v: string) => void;
}

export const PastureFilters: React.FC<PastureFiltersProps> = ({
  retiros,
  selectedRetiro,
  onRetiroChange,
  search,
  onSearchChange,
}) => {
  return (
    <div className="flex flex-col sm:flex-row gap-3">
      <Select value={selectedRetiro} onValueChange={onRetiroChange}>
        <SelectTrigger className="w-full sm:w-[220px]">
          <SelectValue placeholder="Todos os retiros" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos os retiros</SelectItem>
          {retiros.map((r) => (
            <SelectItem key={r.id} value={r.id}>
              {r.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="relative flex-1">
        <Search
          size={18}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          placeholder="Buscar por pasto, retiro ou lote…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10 pr-10"
          autoComplete="off"
        />
        {search && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
            onClick={() => onSearchChange('')}
            aria-label="Limpar busca"
          >
            <X size={16} />
          </Button>
        )}
      </div>
    </div>
  );
};
