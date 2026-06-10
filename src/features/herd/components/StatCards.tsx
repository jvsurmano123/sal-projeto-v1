import React from 'react';
import { Card } from '@/components/ui/card';
import { TrendingUp, Activity, Droplet } from 'lucide-react';

interface StatCardsProps {
  totalAnimals: number;
  avgConsumptionPerAnimal: number;
  totalDailyConsumption: number;
  lotsCount: number;
}

export const StatCards: React.FC<StatCardsProps> = ({
  totalAnimals,
  avgConsumptionPerAnimal,
  totalDailyConsumption,
  lotsCount,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
      <Card className="bg-[#13110e] border-[#ffffff29] rounded-[24px] p-6 shadow-[inset_0_1px_#ffffff0a,0_24px_48px_-32px_#000c]">
        <div className="text-[0.66rem] font-extrabold uppercase tracking-[1.5px] text-[#9a9994] mb-3">
          TOTAL DE ANIMAIS
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-extrabold text-[#fafafa] tracking-tight">
            {totalAnimals}
          </span>
          <span className="text-[0.7rem] font-bold text-[#9a9994] uppercase">CAB</span>
        </div>
        <div className="flex items-center gap-1.5 mt-3 text-[0.66rem] font-semibold text-[#c8c7c2] uppercase tracking-[0.05em]">
          <TrendingUp size={14} className="text-[#c9e265]" />
          <span>EM {lotsCount} LOTES ATIVOS</span>
        </div>
      </Card>

      <Card className="bg-[#13110e] border-[#ffffff29] rounded-[24px] p-6 shadow-[inset_0_1px_#ffffff0a,0_24px_48px_-32px_#000c]">
        <div className="text-[0.66rem] font-extrabold uppercase tracking-[1.5px] text-[#9a9994] mb-3">
          CONSUMO MÉDIO/ANIMAL
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-extrabold text-[#fafafa] tracking-tight">
            {avgConsumptionPerAnimal.toFixed(2)}
          </span>
          <span className="text-[0.7rem] font-bold text-[#9a9994] uppercase">KG/DIA</span>
        </div>
        <div className="flex items-center gap-1.5 mt-3 text-[0.66rem] font-semibold text-[#c8c7c2] uppercase tracking-[0.05em]">
          <Activity size={14} className="text-[#c9e265]" />
          <span>POR CABEÇA</span>
        </div>
      </Card>

      <Card className="bg-[#13110e] border-[#ffffff29] rounded-[24px] p-6 shadow-[inset_0_1px_#ffffff0a,0_24px_48px_-32px_#000c]">
        <div className="text-[0.66rem] font-extrabold uppercase tracking-[1.5px] text-[#9a9994] mb-3">
          CONSUMO TOTAL DIÁRIO
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-extrabold text-[#fafafa] tracking-tight">
            {totalDailyConsumption.toFixed(0)}
          </span>
          <span className="text-[0.7rem] font-bold text-[#9a9994] uppercase">KG/DIA</span>
        </div>
        <div className="flex items-center gap-1.5 mt-3 text-[0.66rem] font-semibold text-[#c8c7c2] uppercase tracking-[0.05em]">
          <Droplet size={14} className="text-[#c9e265]" />
          <span>SUPLEMENTAÇÃO ATIVA</span>
        </div>
      </Card>
    </div>
  );
};
