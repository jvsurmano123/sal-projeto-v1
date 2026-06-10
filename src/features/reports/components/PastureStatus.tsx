import React from 'react';
import { Card, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { CheckCircle2, AlertCircle } from 'lucide-react';

interface PastureStatusProps {
  withLaunches: any[];
  withoutLaunches: any[];
}

export const PastureStatus: React.FC<PastureStatusProps> = ({ withLaunches, withoutLaunches }) => {
  return (
    <div className="grid grid-cols-1 gap-5 mb-8 lg:grid-cols-2">
      {/* Pastos Atendidos */}
      <Card className="border-border/40 bg-card">
        <CardContent className="p-5">
          <h3 className="text-sm font-black text-primary mb-4 flex items-center gap-2">
            <CheckCircle2 size={18} /> PASTOS ATENDIDOS NO PERÍODO ({withLaunches.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {withLaunches.length === 0 ? (
              <span className="text-sm text-muted-foreground">Nenhum pasto atendido.</span>
            ) : (
              withLaunches.map((p: any) => (
                <Badge key={p.id} variant="secondary" className="bg-primary/10 text-primary border border-primary/20 rounded-full px-3 py-1.5 text-xs font-bold">
                  {p.name}
                </Badge>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Pastos Sem Lançamentos */}
      <Card className="border-border/40 bg-card">
        <CardContent className="p-5">
          <h3 className="text-sm font-black text-[#b38053] mb-4 flex items-center gap-2">
            <AlertCircle size={18} /> PASTOS SEM LANÇAMENTOS ({withoutLaunches.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {withoutLaunches.length === 0 ? (
              <span className="text-sm text-muted-foreground">Todos os pastos foram atendidos!</span>
            ) : (
              withoutLaunches.map((p: any) => (
                <Badge key={p.id} variant="secondary" className="bg-[#b38053]/10 text-[#b38053] border border-[#b38053]/20 rounded-full px-3 py-1.5 text-xs font-bold">
                  {p.name}
                </Badge>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
