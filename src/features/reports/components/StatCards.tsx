import React from 'react';
import { Card, CardContent } from '../../../components/ui/card';
import { BarChart3, CheckCircle2, Calendar } from 'lucide-react';

interface StatCardsProps {
  totalBags: number;
  totalKg: number;
  uniquePastures: number;
  recordsCount: number;
}

export const StatCards: React.FC<StatCardsProps> = ({ totalBags, totalKg, uniquePastures, recordsCount }) => {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
      {/* Carga Distribuída (Mês) — gradiente */}
      <Card className="border-0 bg-gradient-to-br from-[#76ab3d] to-[#5a8a2d] text-primary-foreground">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[0.7rem] font-black uppercase tracking-[0.1em] opacity-90">
              Carga Distribuída (Mês)
            </span>
            <BarChart3 size={20} className="opacity-80" />
          </div>
          <div className="text-4xl font-black tracking-tight">
            {totalBags} <small className="text-base font-bold">SC</small>
          </div>
          <p className="mt-2 text-sm opacity-90 font-semibold">
            Total de {totalKg.toLocaleString()}kg movimentados
          </p>
        </CardContent>
      </Card>

      {/* Pastos Atendidos */}
      <Card className="border-border/40 bg-card">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[0.7rem] font-black uppercase tracking-[0.1em] text-primary">
              Pastos Atendidos
            </span>
            <CheckCircle2 size={20} className="text-primary" />
          </div>
          <div className="text-4xl font-black tracking-tight text-foreground">
            {uniquePastures}
          </div>
          <p className="mt-2 text-sm text-muted-foreground font-semibold">
            Unidades produtivas visitadas
          </p>
        </CardContent>
      </Card>

      {/* Frequência */}
      <Card className="border-border/40 bg-card sm:col-span-2 lg:col-span-1">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[0.7rem] font-black uppercase tracking-[0.1em] text-muted-foreground">
              Frequência
            </span>
            <Calendar size={20} className="text-muted-foreground" />
          </div>
          <div className="text-4xl font-black tracking-tight text-foreground">
            {recordsCount}
          </div>
          <p className="mt-2 text-sm text-muted-foreground font-semibold">
            Registros de auditoria no período
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
