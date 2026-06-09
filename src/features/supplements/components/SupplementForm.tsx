import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Plus, Info } from 'lucide-react';

interface SupplementFormProps {
  newName: string;
  setNewName: (v: string) => void;
  newConsumption: string;
  setNewConsumption: (v: string) => void;
  onCreate: () => void;
  isSubmitting: boolean;
}

export const SupplementForm: React.FC<SupplementFormProps> = ({
  newName, setNewName, newConsumption, setNewConsumption, onCreate, isSubmitting
}) => {
  return (
    <Card className="bg-[#13110e] border border-[#ffffff29] rounded-[24px] p-6">
      <CardContent className="p-0 space-y-5">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-[rgba(118,171,61,0.1)] rounded-xl flex items-center justify-center">
            <Plus size={20} className="text-[#c9e265]" />
          </div>
          <h3 className="text-base font-extrabold uppercase tracking-[1px] text-[#fafafa]">
            Novo Suplemento
          </h3>
        </div>

        <div>
          <Label className="text-[0.7rem] font-extrabold text-[#c9e265] uppercase tracking-[1px] block mb-2">
            IDENTIFICAÇÃO DO PRODUTO
          </Label>
          <Input
            type="text"
            placeholder="Ex: Fosbovi 20"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="bg-transparent border-[#ffffff29] text-[#fafafa] rounded-none px-3.5 py-3 text-sm font-medium placeholder:text-[#7a7a76] focus:border-[#c1e64d] focus:ring-1 focus:ring-[#c1e64d]"
          />
        </div>

        <div>
          <Label className="text-[0.7rem] font-extrabold text-[#c9e265] uppercase tracking-[1px] block mb-2">
            CONSUMO (G / CAB / DIA)
          </Label>
          <Input
            type="number"
            placeholder="Ex: 150"
            value={newConsumption}
            onChange={(e) => setNewConsumption(e.target.value)}
            className="bg-transparent border-[#ffffff29] text-[#fafafa] rounded-none px-3.5 py-3 text-sm font-medium placeholder:text-[#7a7a76] focus:border-[#c1e64d] focus:ring-1 focus:ring-[#c1e64d]"
          />
        </div>

        <Button
          onClick={onCreate}
          disabled={isSubmitting}
          className="w-full h-[54px] bg-[#18181a] text-[#fafafa] border-transparent rounded-[9999px] font-medium text-[0.875rem] hover:bg-[#1c1a16] transition-all active:scale-[0.97]"
        >
          <span>CONFIGURAR SUPLEMENTO</span>
        </Button>

        <div className="mt-8 p-5 bg-[#e8e2d3] rounded-2xl border border-[#ffffff29] flex gap-3">
          <Info size={18} className="text-[#13110e] shrink-0 mt-0.5" />
          <p className="text-[0.8rem] text-[#5d4037] font-medium leading-relaxed">
            O consumo configurado será a base para o cálculo de romaneio de carga semanal.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
