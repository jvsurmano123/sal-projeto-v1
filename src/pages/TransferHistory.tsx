import { TransferHistoryPage } from '@/features/transfer-history';
import type { Profile } from '@/types';

const TransferHistory: React.FC<{ profile: Profile | null }> = ({
  profile,
}) => <TransferHistoryPage profile={profile} />;

export default TransferHistory;
