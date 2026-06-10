import React from 'react';
import { Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DatePicker } from '@/components/ui/date-picker';
import type { Retiro } from '@/types';

interface LotFiltersProps {
  retiros: Retiro[];
  selectedRetiroId: string;
  onRetiroChange: (value: string) => void;
  startDate: string;
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  showFilters: boolean;
  onToggleFilters: () => void;
  isAdmin: boolean;
}

export const LotFilters: React.FC<LotFiltersProps> = ({
  retiros,
  selectedRetiroId,
  onRetiroChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  showFilters,
  onToggleFilters,
  isAdmin,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-3 mb-6">
      {showFilters && (
        <div className="flex flex-wrap items-center gap-3 animate-in fade-in-0">
          {isAdmin && (
            <Select value={selectedRetiroId} onValueChange={onRetiroChange}>
              <SelectTrigger className="w-[200px] bg-transparent border-[#ffffff29] text-[#fafafa] rounded-none h-9 text-xs">
                <SelectValue placeholder="Todos os Retiros" />
              </SelectTrigger>
              <SelectContent className="bg-[#13110e] border-[#ffffff29]">
                <SelectItem value="all" className="text-[#fafafa] focus:bg-[#1c1a16] focus:text-[#c9e265]">
                  Todos os Retiros
                </SelectItem>
                {retiros.map((r) => (
                  <SelectItem key={r.id} value={r.id} className="text-[#fafafa] focus:bg-[#1c1a16] focus:text-[#c9e265]">
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <div className="flex items-center gap-2">
            <DatePicker
              value={startDate}
              onChange={onStartDateChange}
              placeholder="De"
              className="w-[160px] h-9 text-xs"
            />
            <span className="text-[0.7rem] text-[#9a9994]">até</span>
            <DatePicker
              value={endDate}
              onChange={onEndDateChange}
              placeholder="Até"
              className="w-[160px] h-9 text-xs"
            />
          </div>
        </div>
      )}

      <Button
        variant="outline"
        size="sm"
        onClick={onToggleFilters}
        className={`ml-auto border-[#ffffff29] text-[#fafafa] bg-transparent hover:bg-[#1c1a16] hover:text-[#fafafa] rounded-full text-[0.75rem] font-semibold tracking-wide ${
          showFilters ? 'border-[#c9e265] text-[#c9e265]' : ''
        }`}
      >
        <Filter size={14} className="mr-2" />
        FILTRAR
      </Button>
    </div>
  );
};
