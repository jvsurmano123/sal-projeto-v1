import React from 'react';
import { Map as MapIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

interface FarmOnboardingProps {
  newFarmName: string;
  setNewFarmName: (v: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
}

/**
 * FarmOnboarding — Formulário de criação de fazenda quando profile.farm_id é null.
 *
 * Usa Card, Input, Button e Label shadcn.
 * Cores: bg-[#080706] para icon-box, text-[#c9e265] para ícone.
 * Zero inline styles — tudo Tailwind.
 */
export const FarmOnboarding: React.FC<FarmOnboardingProps> = ({
  newFarmName,
  setNewFarmName,
  onSubmit,
  isSubmitting,
}) => {
  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4 md:p-6">
      <Card className="max-w-[480px] w-full text-center rounded-3xl border border-border bg-card p-8">
        {/* Ícone */}
        <div className="flex items-center justify-center w-20 h-20 mx-auto mb-8 rounded-3xl bg-[#080706]">
          <MapIcon size={40} className="text-[#c9e265]" />
        </div>

        {/* Título */}
        <h2 className="text-2xl font-bold text-foreground mb-3">Excelência Máxima</h2>
        <p className="text-muted-foreground mb-8 text-base leading-relaxed">
          Seja bem-vindo. Vamos configurar sua primeira unidade de produção tecnológica.
        </p>

        {/* Input: Nome da Fazenda */}
        <div className="mb-8 text-left">
          <Label
            htmlFor="farm-name"
            className="block text-[0.7rem] font-extrabold mb-2.5 text-foreground uppercase tracking-wider"
          >
            NOME DA PROPRIEDADE
          </Label>
          <Input
            id="farm-name"
            type="text"
            placeholder="Ex: Fazenda Horizonte Sustentável"
            value={newFarmName}
            onChange={(e) => setNewFarmName(e.target.value)}
            className="w-full text-left"
          />
        </div>

        {/* Botão Submit */}
        <Button
          onClick={onSubmit}
          disabled={isSubmitting}
          className="w-full justify-center py-4 text-sm font-bold"
          size="lg"
        >
          {isSubmitting ? 'PROCESSANDO...' : 'INICIAR GESTÃO ESTRATÉGICA'}
        </Button>
      </Card>
    </div>
  );
};
