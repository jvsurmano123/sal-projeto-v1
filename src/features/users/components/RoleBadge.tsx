import React from 'react';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck } from 'lucide-react';

export const roleLabels: Record<string, string> = {
  admin: 'Administrador',
  controller: 'Controller',
  foreman: 'Capataz Geral',
  cowboy: 'Vaqueiro',
  supplementer: 'Salgador',
  viewer: 'Visualizador'
};

const roleClass: Record<string, string> = {
  admin: 'bg-signal/10 text-signal border-signal/20',
  controller: 'bg-primary/10 text-primary border-primary/20',
  foreman: 'bg-chart-2/10 text-chart-2 border-chart-2/20',
  cowboy: 'bg-chart-4/10 text-chart-4 border-chart-4/20',
  supplementer: 'bg-chart-3/10 text-chart-3 border-chart-3/20',
  viewer: 'bg-muted text-muted-foreground border-border',
};

interface RoleBadgeProps {
  role: string;
  isCurrentUser?: boolean;
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({ role, isCurrentUser }) => {
  const colors = roleClass[role] || 'bg-muted text-muted-foreground border-border';
  const label = roleLabels[role] || role;

  return (
    <Badge variant="outline"
      className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold border ${colors}`}>
      <ShieldCheck size={13} />
      {label}
      {isCurrentUser && <span className="text-[0.6rem] opacity-60">(Você)</span>}
    </Badge>
  );
};
