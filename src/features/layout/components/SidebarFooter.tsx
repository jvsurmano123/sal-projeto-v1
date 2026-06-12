import React from 'react';
import { LogOut } from 'lucide-react';
import { Avatar, AvatarFallback } from '../../../components/ui/avatar';
import { Button } from '../../../components/ui/button';
import { supabase } from '../../../lib/supabase';
import { useNavigate } from 'react-router-dom';
import type { Profile } from '../../../types';

interface SidebarFooterProps {
  profile: Profile | null;
  isCollapsed: boolean;
  onLogout?: () => void;
}

export const SidebarFooter: React.FC<SidebarFooterProps> = ({ profile, isCollapsed, onLogout }) => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
    onLogout?.();
  };

  return (
    <div className={`border-t ${isCollapsed ? 'p-2' : 'p-4'}`}>
      <div className={`flex items-center gap-3 ${isCollapsed ? 'justify-center' : ''}`}>
        <Avatar className={isCollapsed ? 'h-8 w-8' : 'h-9 w-9'}>
          <AvatarFallback className="bg-primary text-primary-foreground text-sm font-bold">
            {profile?.full_name?.charAt(0) || 'U'}
          </AvatarFallback>
        </Avatar>
        {!isCollapsed && (
          <div className="flex-1 overflow-hidden">
            <p className="text-sm font-bold leading-none">{profile?.full_name?.split(' ')[0] || 'Usuário'}</p>
            <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wide">{profile?.role || '—'}</p>
          </div>
        )}
      </div>
      <Button
        variant="ghost"
        className={`w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10 ${isCollapsed ? 'justify-center px-0 mt-2' : 'mt-3'}`}
        onClick={handleLogout}
      >
        <LogOut className="h-4 w-4" />
        {!isCollapsed && <span className="ml-2">Sair do Sistema</span>}
      </Button>
    </div>
  );
};
