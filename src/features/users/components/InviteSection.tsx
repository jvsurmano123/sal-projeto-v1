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
    <Card className="mt-10 bg-card border border rounded-none p-8 relative overflow-hidden">
      <CardContent className="p-0 relative z-10">
        <div className="absolute -top-2 -right-1 text-[15rem] font-black text-foreground/3 pointer-events-none select-none leading-none">
          +
        </div>
        
        <div className="flex flex-wrap gap-8 items-center">
          <div className="flex-[2] min-w-[300px]">
            <h3 className="text-[1.4rem] font-bold text-card-foreground mb-3">
              Convide novos membros
            </h3>
            <p className="text-base text-muted-foreground font-medium leading-relaxed">
              Compartilhe o link de acesso exclusivo da sua fazenda. 
              Os novos colaboradores entrarão automaticamente como <strong>Vaqueiros</strong> e você poderá ajustar o cargo deles após o cadastro.
            </p>
          </div>
          
          <div className="flex-1 min-w-[200px]">
            <Button
              onClick={handleCopyLink}
              className="w-full h-auto py-4 px-6 bg-card text-card-foreground border-none rounded-none flex items-center justify-center gap-3 font-extrabold text-[0.9rem] hover:bg-secondary transition-all"
            >
              {copied ? <Check size={18} className="text-signal" /> : <Copy size={18} />}
              <span>{copied ? 'LINK COPIADO!' : 'COPIAR LINK DE ACESSO'}</span>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
