import React from 'react';
import { Activity, CheckCircle, TrendingUp } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * OperationalInsights — Card com 2 seções de insights operacionais:
 * "Confiabilidade Máxima" e "Dica de Eficiência".
 *
 * Cores: bg-card para card de dica, text-signal para ícones.
 * Zero inline styles — tudo Tailwind.
 */
export const OperationalInsights: React.FC = () => {
  return (
    <Card className="rounded-none border border-border bg-card overflow-hidden p-0 flex flex-col">
      <CardHeader className="px-6 pt-6 pb-0">
        <CardTitle className="flex items-center gap-2 text-[0.75rem] font-extrabold uppercase tracking-[1.5px] text-foreground">
          <Activity size={16} />
          Insights Operacionais
        </CardTitle>
      </CardHeader>

      <div className="flex flex-col gap-5 p-6 pt-4 flex-1">
        {/* Confiabilidade Máxima */}
        <div className="flex gap-4 items-start p-5 bg-card rounded-none border border-border">
          <div className="flex items-center justify-center w-11 h-11 rounded-none bg-background border-none shrink-0">
            <CheckCircle size={22} className="text-signal" />
          </div>
          <div>
            <p className="text-[0.95rem] font-extrabold text-card-foreground mb-1">
              Confiabilidade Máxima
            </p>
            <p className="text-[0.85rem] text-muted-foreground font-medium leading-relaxed">
              Dados validados e sincronizados para a operação atual.
            </p>
          </div>
        </div>

        {/* Dica de Eficiência */}
        <div className="p-6 bg-card rounded-none text-primary-foreground relative overflow-hidden flex-1 flex flex-col justify-center">
          <p className="text-[0.65rem] font-extrabold opacity-50 uppercase mb-3 tracking-wider">
            Dica de Eficiência
          </p>
          <p className="text-base font-semibold leading-relaxed relative z-10 mb-4">
            O uso de dados precisos na distribuição pode reduzir custos em até 15%.
          </p>
          <TrendingUp
            size={100}
            className="absolute -bottom-4 -right-4 opacity-[0.08] pointer-events-none"
          />
        </div>
      </div>
    </Card>
  );
};
