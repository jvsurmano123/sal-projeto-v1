import React from 'react';
import { ApprovalsPage } from '@/features/approvals';
import type { Profile } from '@/types';

interface ApprovalsPageProps {
  profile: Profile | null;
}

const ApprovalsPageWrapper: React.FC<ApprovalsPageProps> = ({ profile }) => {
  return <ApprovalsPage profile={profile} />;
};

export default ApprovalsPageWrapper;
