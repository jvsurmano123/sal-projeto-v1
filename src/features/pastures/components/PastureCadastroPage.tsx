import React from 'react';
import type { Profile } from '@/types';

interface Props {
  profile: Profile | null;
}

/** Stub — será substituído pela implementação completa na Task 3 */
export const PastureCadastroPage: React.FC<Props> = ({ profile: _profile }) => {
  return (
    <div className="p-4">
      <p className="text-muted-foreground text-sm">
        Cadastro manual de pastos (será migrado na Task 3)
      </p>
    </div>
  );
};

export default PastureCadastroPage;
