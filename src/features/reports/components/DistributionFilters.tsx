import React from 'react';
import { Card, CardContent } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { Filter, Warehouse } from 'lucide-react';
import type { Retiro } from '../../../types';

interface DistributionFiltersProps {
  retiros: Retiro[];
  startDate: string;
  endDate: string;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  selectedRetiroId: string;
  onRetiroChange: (retiroId: string) => void;
}

export const DistributionFilters: React.FC<DistributionFiltersProps> = ({
  retiros,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  selectedRetiroId,
  onRetiroChange,
}) => {
  return (
    <Card className="mb-6 bg-background border-border/40">
      <CardContent className="p-4">
        <div className="flex flex-wrap gap-4 items-center">
          {/* Período */}
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-foreground" />
            <span className="font-extrabold text-[0.7rem] text-foreground">PERÍODO:</span>
          </div>

          <div className="flex items-center gap-3 flex-1 min-w-[280px]">
            <Input
              type="date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              className="flex-1 font-semibold"
            />
            <span className="text-muted-foreground text-sm">→</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              className="flex-1 font-semibold"
            />
          </div>

          {/* Retiro */}
          <div className="flex items-center gap-4 border-l border-border/40 pl-4">
            <div className="flex items-center gap-2">
              <Warehouse size={18} className="text-foreground" />
              <span className="font-extrabold text-[0.7rem] text-foreground">RETIRO:</span>
            </div>
            <Select value={selectedRetiroId} onValueChange={onRetiroChange}>
              <SelectTrigger className="min-w-[180px] font-semibold">
                <SelectValue placeholder="Todos os Retiros" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os Retiros</SelectItem>
                {retiros.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
