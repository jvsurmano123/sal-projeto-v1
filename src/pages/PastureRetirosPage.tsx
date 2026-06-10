import { PastureRetirosPage } from '@/features/pastures';
import type { Profile } from '@/types';

const Page: React.FC<{ profile: Profile | null }> = ({ profile }) => (
  <PastureRetirosPage profile={profile} />
);

export default Page;
