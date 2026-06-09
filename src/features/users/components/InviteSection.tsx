import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import type { Profile } from '@/types';

interface InviteSectionProps {
  profile: Profile | null;
}

export const InviteSection: React.FC<InviteSectionProps> = ({ profile }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    if (!profile?.farm_id) {
      toast.error('Erro ao identificar fazenda.');
      return;
    }
    const farmName = (profile as any)?.farms?.name || 'Fazenda';
    const link = `${window.location.origin}/signup?invite=${profile.farm_id}&name=${encodeURIComponent(farmName)}`;
    navigator.clipboard.writeText(link);
    setCopied(true);
    toast.success('Link de convite copiado!');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card className="mt-10 bg-[#13110e] border border-[#ffffff29] rounded-[24px] p-8 relative overflow-hidden">
      <CardContent className="p-0 relative z-10">
        <div className="absolute -top-2 -right-1 text-[15rem] font-black text-[rgba(255,255,255,0.03)] pointer-events-none select-none leading-none">
          +
        </div>
        
        <div className="flex flex-wrap gap-8 items-center">
          <div className="flex-[2] min-w-[300px]">
            <h3 className="text-[1.4rem] font-bold text-[#fafafa] mb-3">
              Convide novos membros
            </h3>
            <p className="text-base text-[#9a9994] font-medium leading-relaxed">
              Compartilhe o link de acesso exclusivo da sua fazenda. 
              Os novos colaboradores entrarão automaticamente como <strong>Vaqueiros</strong> e você poderá ajustar o cargo deles após o cadastro.
            </p>
          </div>
          
          <div className="flex-1 min-w-[200px]">
            <Button
              onClick={handleCopyLink}
              className="w-full h-auto py-4 px-6 bg-[#13110e] text-[#fafafa] border-none rounded-[9999px] flex items-center justify-center gap-3 font-extrabold text-[0.9rem] hover:bg-[#1c1a16] transition-all"
            >
              {copied ? <Check size={18} className="text-[#c9e265]" /> : <Copy size={18} />}
              <span>{copied ? 'LINK COPIADO!' : 'COPIAR LINK DE ACESSO'}</span>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
