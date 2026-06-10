import { DashboardPage } from '@/features/dashboard';
import type { Profile } from '@/types';

interface DashboardProps {
  profile: Profile | null;
}

const Dashboard: React.FC<DashboardProps> = ({ profile }) => {
  return <DashboardPage profile={profile} />;
};

export default Dashboard;
