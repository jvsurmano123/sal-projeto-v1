import React from 'react';
import { ConfinementPage } from '../features/confinement';
import type { Profile } from '../types';

interface Props {
  profile: Profile | null;
}

const Confinement: React.FC<Props> = ({ profile }) => {
  return <ConfinementPage profile={profile} />;
};

export default Confinement;
