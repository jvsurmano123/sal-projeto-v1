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

export const roleColors: Record<string, string> = {
  admin: '#76ab3d',
  controller: '#2e7d32',
  foreman: '#a67b5b',
  cowboy: '#5d4037',
  supplementer: '#1b5e20',
  viewer: '#607d8b'
};

interface RoleBadgeProps {
  role: string;
  isCurrentUser?: boolean;
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({ role, isCurrentUser }) => {
  const color = roleColors[role] || '#9a9994';
  const label = roleLabels[role] || role;

  return (
    <Badge
      variant="outline"
      className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[10px] text-[0.8rem] font-extrabold border"
      style={{
        backgroundColor: `${color}20`,
        color: color,
        borderColor: `${color}30`
      }}
    >
      <ShieldCheck size={14} />
      {label}
      {isCurrentUser && <span className="text-[0.65rem] opacity-60">(Você)</span>}
    </Badge>
  );
};
