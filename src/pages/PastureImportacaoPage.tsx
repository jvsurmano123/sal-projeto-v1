import { PastureImportacaoPage } from '@/features/pastures';
import type { Profile } from '@/types';

const Page: React.FC<{ profile: Profile | null }> = ({ profile }) => (
  <PastureImportacaoPage profile={profile} />
);

export default Page;
