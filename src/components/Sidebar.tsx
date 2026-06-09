import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar, SidebarContent } from './ui/sidebar';
import { SidebarHeader, SidebarNav, SidebarFooter, SidebarThemeToggle } from '../features/layout';
import SyncStatus from './SyncStatus';
import { supabase } from '../lib/supabase';
import { TransferService } from '../services/transferService';
import type { Profile } from '../types';

interface SidebarProps {
  profile: Profile | null;
  isOpen?: boolean;
  isCollapsed?: boolean;
  onClose?: () => void;
  onToggleCollapse?: () => void;
}

const SidebarComponent: React.FC<SidebarProps> = ({
  profile,
  isOpen: _isOpen,
  isCollapsed,
  onClose,
  onToggleCollapse
}) => {
  const navigate = useNavigate();
  const [pendingApprovals, setPendingApprovals] = React.useState(0);

  React.useEffect(() => {
    const fetchPendingCount = async () => {
      if (profile?.id && profile.role === 'foreman') {
        try {
          const count = await TransferService.contarAprovacoesPendentes(
            profile.id,
            profile.retiro_ids
          );
          setPendingApprovals(count);
        } catch (err) {
          console.error('Erro ao buscar contagem de aprovações:', err);
        }
      }
    };

    fetchPendingCount();

    // Sincronização em Tempo Real (Realtime)
    let subscription: any;
    if (profile?.id && profile.role === 'foreman') {
      subscription = TransferService.subscribeApprovals(
        profile.id,
        profile.retiro_ids,
        () => {
          fetchPendingCount();
        }
      );
    }

    // Listener para eventos locais
    const handleUpdate = () => fetchPendingCount();
    window.addEventListener('update-approvals-count', handleUpdate);

    return () => {
      window.removeEventListener('update-approvals-count', handleUpdate);
      if (subscription) subscription.unsubscribe();
    };
  }, [profile?.id, profile?.role, profile?.retiro_ids?.join(',')]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
    if (onClose) onClose();
  };

  return (
    <Sidebar
      variant="sidebar"
      collapsible={isCollapsed ? 'icon' : 'offcanvas'}
    >
      <SidebarContent>
        <SidebarHeader isCollapsed={isCollapsed ?? false} onToggleCollapse={onToggleCollapse ?? (() => {})} />

        <div className="px-3 py-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Módulos</p>
        </div>

        <SidebarNav
          profile={profile}
          isCollapsed={isCollapsed ?? false}
          pendingApprovals={pendingApprovals}
          onNavigate={onClose}
        />

        <SyncStatus isCollapsed={isCollapsed} />

        <SidebarThemeToggle isCollapsed={isCollapsed ?? false} />

        <SidebarFooter profile={profile} isCollapsed={isCollapsed ?? false} onLogout={handleLogout} />
      </SidebarContent>
    </Sidebar>
  );
};

export default SidebarComponent;
