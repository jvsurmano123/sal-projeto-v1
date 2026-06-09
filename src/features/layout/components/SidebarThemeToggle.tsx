import React from 'react';
import { Switch } from '../../../components/ui/switch';
import { Label } from '../../../components/ui/label';
import { useTheme } from '../../../hooks/useTheme';

interface SidebarThemeToggleProps {
  isCollapsed: boolean;
}

export const SidebarThemeToggle: React.FC<SidebarThemeToggleProps> = ({ isCollapsed }) => {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className={`flex items-center gap-3 px-3 py-2 ${isCollapsed ? 'justify-center' : ''}`}>
      {!isCollapsed && <Label className="text-sm font-medium">Modo escuro</Label>}
      <Switch
        checked={theme === 'dark'}
        onCheckedChange={toggleTheme}
        title={theme === 'dark' ? 'Modo escuro ligado — clique para desligar' : 'Modo escuro desligado — clique para ligar'}
      />
    </div>
  );
};
