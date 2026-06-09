import React from 'react';
import { UsersPage } from '@/features/users';
import type { Profile } from '@/types';

interface UsersProps {
  profile: Profile | null;
}

const Users: React.FC<UsersProps> = ({ profile }) => {
  return <UsersPage profile={profile} />;
};

export default Users;
