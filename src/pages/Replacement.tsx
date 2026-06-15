import React from 'react';
import { ReplacementPage } from '../features/replacement';
import type { Profile } from '../types';

interface Props {
  profile: Profile | null;
}

const Replacement: React.FC<Props> = ({ profile }) => {
  return <ReplacementPage profile={profile} />;
};

export default Replacement;
