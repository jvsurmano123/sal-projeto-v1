import React from 'react';
import { History, Calendar } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface RetroactivePanelProps {
  isRetroactive: boolean;
  onToggle: (value: boolean) => void;
  retroactiveDate: string;
  onDateChange: (value: string) => void;
}

export const RetroactivePanel: React.FC<RetroactivePanelProps> = ({
  isRetroactive,
  onToggle,
  retroactiveDate,
  onDateChange,
}) => {
  return (
    <Card
      className={`mb-6 border transition-colors ${
        isRetroactive
          ? 'border-destructive/40 bg-destructive/5'
          : 'border-border bg-card'
      }`}
    >
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-none ${
                isRetroactive ? 'bg-destructive' : 'bg-primary'
              } text-primary-foreground`}
            >
              <History size={18} />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide">
                LANÇAMENTO RETROATIVO
              </p>
              <p className="text-[0.6rem] font-semibold text-muted-foreground">
                {isRetroactive
                  ? 'Modo de correção ativado'
                  : 'Apenas para administradores'}
              </p>
            </div>
          </div>
          <Switch
            checked={isRetroactive}
            onCheckedChange={onToggle}
            aria-label="Ativar modo retroativo"
          />
        </div>

        {isRetroactive && (
          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
            <Label className="text-[0.65rem] font-bold uppercase tracking-wider text-destructive">
              Data do Abastecimento
            </Label>
            <div className="flex items-center gap-3">
              <Calendar size={20} className="text-destructive" />
              <Input
                type="date"
                value={retroactiveDate}
                max={new Date().toISOString().split('T')[0]}
                onChange={(e) => onDateChange(e.target.value)}
                className="flex-1 border-destructive/30 font-bold"
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
