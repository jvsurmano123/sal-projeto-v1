import React from 'react';
import { ChevronsLeft } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import Logo from '../../../components/Logo';

interface SidebarHeaderProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const SidebarHeader: React.FC<SidebarHeaderProps> = ({ isCollapsed, onToggleCollapse }) => {
  return (
    <div className="flex items-center gap-2 px-4 py-4">
      <Logo style={{ height: isCollapsed ? '28px' : '40px', width: 'auto' }} />
      {!isCollapsed && (
        <Button
          variant="outline"
          size="icon"
          className="ml-auto h-8 w-8 shrink-0"
          onClick={onToggleCollapse}
          title="Recolher menu"
        >
          <ChevronsLeft className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
};
