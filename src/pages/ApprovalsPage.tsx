import React from 'react';
import { ShieldCheck } from 'lucide-react';
import TransferApprovals from '../components/transfers/TransferApprovals';
import type { Profile } from '../types';

interface ApprovalsPageProps {
  profile: Profile | null;
}

const ApprovalsPage: React.FC<ApprovalsPageProps> = ({ profile }) => {
  return (
    <div className="w-full relative">
      <div className="bg-grafismo-m" />

      <div className="max-w-[1400px] mx-auto relative z-[1]">
        <header className="flex items-center gap-6 mb-8 animate-[slideDownFade_0.6s_cubic-bezier(0.16,1,0.3,1)] max-md:flex-col max-md:items-center max-md:gap-4 max-md:text-center">
          <div className="flex-1 max-md:w-full max-md:text-center">
            <h1 className="flex items-center gap-3 text-2rem font-extrabold text-white m-0 tracking-tight max-md:justify-center max-md:text-1.5rem max-md:gap-2">
              <div className="bg-[#c9e265] text-white w-11 h-11 flex items-center justify-center rounded-xl shadow-lg shadow-green-500/20 max-sm:w-9 max-sm:h-9">
                <ShieldCheck size={24} className="max-sm:w-[18px] max-sm:h-[18px]" />
              </div>
              Aprovações
            </h1>
            <p className="text-[#c8c7c2] mt-1.5 m-0 text-base font-medium leading-relaxed max-w-[600px] max-md:text-[0.9rem] max-md:mx-auto max-md:max-w-[680px]">
              Gerencie pedidos de transferência entre seus retiros
            </p>
          </div>
        </header>

        <main>
          {profile ? (
            <TransferApprovals profile={profile} />
          ) : (
            <div className="bg-[var(--card-bg)] border border-[var(--glass-border)] rounded-[20px] py-[60px] text-center flex flex-col items-center gap-5">
              <div className="w-12 h-12 border-4 border-[var(--glass-border)] border-t-[#c9e265] rounded-full animate-spin" />
              <p>Carregando perfil do usuário...</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default ApprovalsPage;
