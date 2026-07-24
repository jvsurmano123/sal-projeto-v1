import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { DashboardPage } from '@/features/dashboard';
import { PastureAnalyticsPage } from '@/features/dashboard/components/PastureAnalyticsPage';
import { MobileHome } from '@/components/MobileHome';
import type { Profile } from '@/types';

interface DashboardProps {
  profile: Profile | null;
}

const Dashboard: React.FC<DashboardProps> = ({ profile }) => {
  const location = useLocation();

  if (location.pathname === '/pastagens-analytics') {
    return <PastureAnalyticsPage profile={profile} />;
  }

  // Mobile: mostra home com botões grandes
  // Desktop: mostra dashboard com gráficos
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' && window.innerWidth < 768
  );

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  if (isMobile) {
    return <MobileHome profile={profile} />;
  }

  return <DashboardPage profile={profile} />;
};

export default Dashboard;
