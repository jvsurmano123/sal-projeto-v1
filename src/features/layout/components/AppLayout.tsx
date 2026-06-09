import React from 'react';
import SidebarComponent from '../../../components/Sidebar';
import BottomNav from '../../../components/BottomNav';
import { MobileHeader } from './MobileHeader';
import type { Profile } from '../../../types';

interface AppLayoutProps {
  profile: Profile | null;
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ profile, children }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar — desktop only */}
      <div className="hidden md:block">
        <SidebarComponent
          profile={profile}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(v => !v)}
        />
      </div>

      {/* Mobile header */}
      <MobileHeader onMenuToggle={() => setIsMobileMenuOpen(v => !v)} />

      {/* Mobile sidebar overlay */}
      {isMobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm md:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 z-50 w-72 md:hidden">
            <SidebarComponent
              profile={profile}
              isOpen={isMobileMenuOpen}
              onClose={() => setIsMobileMenuOpen(false)}
            />
          </div>
        </>
      )}

      {/* Main content */}
      <main className={`flex-1 overflow-y-auto pb-20 md:pb-0 ${isSidebarCollapsed ? 'md:ml-16' : 'md:ml-64'}`}>
        {children}
      </main>

      {/* Bottom nav — mobile only */}
      <BottomNav profile={profile} />
    </div>
  );
};
