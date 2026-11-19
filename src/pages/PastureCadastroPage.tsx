import { PastureCadastroPage } from '@/features/pastures/components/PastureCadastroPage';
import type { Profile } from '@/types';

const Page: React.FC<{ profile: Profile | null }> = ({ profile }) => (
  <PastureCadastroPage profile={profile} />
);

export default Page;
