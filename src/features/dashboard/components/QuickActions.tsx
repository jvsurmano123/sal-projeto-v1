import React from 'react';
import { Map as MapIcon, FileText, Users, ArrowRight, BarChart3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';

interface QuickActionsProps {
  onGenerateReport: () => void;
}

/**
 * QuickActions — Card com 3 ações estratégicas:
 * Mapeamento (/pastos), Gerar Escala (modal), Lotes (/rebanho).
 *
 * Zero inline styles — tudo Tailwind.
 */
export const QuickActions: React.FC<QuickActionsProps> = ({ onGenerateReport }) => {
  return (
    <Card className="rounded-none border border-border bg-card overflow-hidden p-0">
      <CardHeader className="px-6 pt-6 pb-0">
        <CardTitle className="flex items-center gap-2 text-[0.75rem] font-extrabold uppercase tracking-[1.5px] text-muted-foreground">
          <BarChart3 size={16} />
          Ações Estratégicas
        </CardTitle>
      </CardHeader>

      <div className="flex flex-col gap-4 p-6 pt-4">
        {/* Mapeamento */}
        <Link
          to="/pastos"
          className="flex items-center justify-between p-4 rounded-lg hover:bg-accent/50 transition-colors group"
        >
          <div className="flex items-center gap-4">
            <div className="flex items-center justify-center w-10 h-10 rounded-none bg-primary-foreground">
              <MapIcon size={24} className="text-signal" />
            </div>
            <div>
              <span className="block text-sm font-bold text-foreground">Mapeamento</span>
              <span className="block text-xs text-muted-foreground">Limites via KML</span>
            </div>
          </div>
          <ArrowRight size={20} className="text-muted-foreground group-hover:text-signal transition-colors" />
        </Link>

        {/* Gerar Escala */}
        <button
          onClick={onGenerateReport}
          className="flex items-center justify-between p-4 rounded-lg hover:bg-accent/50 transition-colors group w-full text-left bg-transparent border-none cursor-pointer"
        >
          <div className="flex items-center gap-4">
            <div className="flex items-center justify-center w-10 h-10 rounded-none bg-primary-foreground">
              <FileText size={24} className="text-signal" />
            </div>
            <div>
              <span className="block text-sm font-bold text-foreground">Gerar Escala</span>
              <span className="block text-xs text-muted-foreground">Relatório em PDF</span>
            </div>
          </div>
          <ArrowRight size={20} className="text-muted-foreground group-hover:text-signal transition-colors" />
        </button>

        {/* Lotes */}
        <Link
          to="/rebanho"
          className="flex items-center justify-between p-4 rounded-lg hover:bg-accent/50 transition-colors group"
        >
          <div className="flex items-center gap-4">
            <div className="flex items-center justify-center w-10 h-10 rounded-none bg-primary-foreground">
              <Users size={24} className="text-signal" />
            </div>
            <div>
              <span className="block text-sm font-bold text-foreground">Lotes</span>
              <span className="block text-xs text-muted-foreground">Nutrição animal</span>
            </div>
          </div>
          <ArrowRight size={20} className="text-muted-foreground group-hover:text-signal transition-colors" />
        </Link>
      </div>
    </Card>
  );
};
