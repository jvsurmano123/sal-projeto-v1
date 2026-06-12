import React from 'react';
import { Outlet } from 'react-router-dom';
import SidebarComponent from '../../../components/Sidebar';
import BottomNav from '../../../components/BottomNav';
import { MobileHeader } from './MobileHeader';
import { SidebarProvider } from '../../../components/ui/sidebar';
import ErrorBoundary from '../../../components/ErrorBoundary';
import PWAUpdateToast from '../../../components/PWAUpdateToast';
import type { Profile } from '../../../types';

interface AppLayoutProps {
  profile: Profile | null;
  children?: React.ReactNode;
  isOffline?: boolean;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ profile, children, isOffline }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);

  return (
    <SidebarProvider>
      {/* ── Offline Banner ── */}
      {isOffline && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 9999,
          background: 'var(--accent-brown, #b38053)',
          color: '#fff',
          textAlign: 'center',
          padding: '6px 16px',
          fontSize: '0.75rem',
          fontWeight: 700,
          letterSpacing: '0.05em',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px'
        }}>
          <span>MODO OFFLINE — Dados salvos localmente serão sincronizados quando reconectar</span>
        </div>
      )}

      <div className={`flex h-screen overflow-hidden bg-background ${isOffline ? 'pt-[30px]' : ''}`}>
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
          <ErrorBoundary>
            <React.Suspense fallback={
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', color: 'var(--primary-dark)', fontFamily: 'var(--font-display)', fontWeight: 800 }}>
                Carregando módulo...
              </div>
            }>
              {children || <Outlet />}
            </React.Suspense>
          </ErrorBoundary>
        </main>

        {/* Bottom nav — mobile only */}
        <BottomNav profile={profile} />

        {/* ── PWA Update Toast ── */}
        <PWAUpdateToast onRefresh={() => window.__pwaUpdateSW?.()} />
      </div>
    </SidebarProvider>
  );
};

