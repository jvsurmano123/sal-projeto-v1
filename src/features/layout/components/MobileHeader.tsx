import React from 'react';
import { Button } from '../../../components/ui/button';
import { Menu } from 'lucide-react';
import Logo from '../../../components/Logo';
import SyncStatusIndicator from '../../../components/transfers/SyncStatusIndicator';

interface MobileHeaderProps {
  onMenuToggle: () => void;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({ onMenuToggle }) => {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background px-4 py-3 md:hidden">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onMenuToggle}>
          <Menu className="h-5 w-5" />
        </Button>
        <Logo style={{ height: '28px', width: 'auto' }} />
      </div>
      <SyncStatusIndicator />
    </header>
  );
};
