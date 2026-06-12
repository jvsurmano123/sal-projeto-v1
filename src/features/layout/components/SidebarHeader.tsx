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
    <div className={`flex items-center ${isCollapsed ? 'justify-center py-4' : 'gap-2 px-4 py-4'}`}>
      {isCollapsed ? (
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#18181a] text-[#c9e265] font-black text-xl tracking-tighter shadow-sm">
          M
        </div>
      ) : (
        <>
          <Logo style={{ height: '40px', width: 'auto' }} />
          <Button
            variant="outline"
            size="icon"
            className="ml-auto h-8 w-8 shrink-0"
            onClick={onToggleCollapse}
            title="Recolher menu"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
        </>
      )}
    </div>
  );
};
