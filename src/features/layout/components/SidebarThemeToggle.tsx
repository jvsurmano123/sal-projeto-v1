import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { Switch } from '../../../components/ui/switch';
import { Label } from '../../../components/ui/label';
import { Button } from '../../../components/ui/button';
import { useTheme } from '../../../hooks/useTheme';

interface SidebarThemeToggleProps {
  isCollapsed: boolean;
}

export const SidebarThemeToggle: React.FC<SidebarThemeToggleProps> = ({ isCollapsed }) => {
  const { theme, toggleTheme } = useTheme();

  if (isCollapsed) {
    return (
      <div className="flex items-center justify-center py-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          className="h-8 w-8 text-muted-foreground hover:text-foreground rounded-[10px]"
          title={theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between px-4 py-2">
      <Label className="text-sm font-medium">Modo escuro</Label>
      <Switch
        checked={theme === 'dark'}
        onCheckedChange={toggleTheme}
        title={theme === 'dark' ? 'Modo escuro ligado' : 'Modo escuro desligado'}
      />
    </div>
  );
};

