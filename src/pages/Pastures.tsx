import { PasturesPage } from '@/features/pastures';
import type { Profile } from '@/types';

const Pastures: React.FC<{ profile: Profile | null }> = ({ profile }) => (
  <PasturesPage profile={profile} />
);

export default Pastures;
