import React from 'react';
import { SupplementsPage } from '@/features/supplements';
import type { Profile } from '@/types';

interface SupplementsProps {
  profile: Profile | null;
}

const Supplements: React.FC<SupplementsProps> = ({ profile }) => {
  return <SupplementsPage profile={profile} />;
};

export default Supplements;
