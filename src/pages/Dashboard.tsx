import { useLocation } from 'react-router-dom';
import { DashboardPage } from '@/features/dashboard';
import { PastureAnalyticsPage } from '@/features/dashboard/components/PastureAnalyticsPage';
import type { Profile } from '@/types';

interface DashboardProps {
  profile: Profile | null;
}

const Dashboard: React.FC<DashboardProps> = ({ profile }) => {
  const location = useLocation();

  if (location.pathname === '/pastagens-analytics') {
    return <PastureAnalyticsPage profile={profile} />;
  }

  return <DashboardPage profile={profile} />;
};

export default Dashboard;
