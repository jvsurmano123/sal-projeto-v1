import React from 'react';
import type { Profile } from '@/types';

interface Props {
  profile: Profile | null;
}

/** Stub — será substituído pela implementação completa na Task 3 */
export const PastureImportacaoPage: React.FC<Props> = ({ profile: _profile }) => {
  return (
    <div className="p-4">
      <p className="text-muted-foreground text-sm">
        Importação KML (será migrada na Task 3)
      </p>
    </div>
  );
};

export default PastureImportacaoPage;
