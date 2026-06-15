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
    <Card className="bg-card border border rounded-none p-6">
      <CardContent className="p-0 space-y-5">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-signal/10 rounded-none flex items-center justify-center">
            <Plus size={20} className="text-signal" />
          </div>
          <h3 className="text-base font-extrabold uppercase tracking-[1px] text-card-foreground">
            Novo Suplemento
          </h3>
        </div>

        <div>
          <Label className="text-[0.7rem] font-extrabold text-signal uppercase tracking-[1px] block mb-2">
            IDENTIFICAÇÃO DO PRODUTO
          </Label>
          <Input
            type="text"
            placeholder="Ex: Recria 150g"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="bg-transparent border text-card-foreground rounded-none px-3.5 py-3 text-sm font-medium placeholder:text-muted-foreground focus:border-ring focus:ring-1 focus:ring-ring"
          />
        </div>

        <div>
          <Label className="text-[0.7rem] font-extrabold text-signal uppercase tracking-[1px] block mb-2">
            CONSUMO (G / CAB / DIA)
          </Label>
          <Input
            type="number"
            placeholder="Ex: 150"
            value={newConsumption}
            onChange={(e) => setNewConsumption(e.target.value)}
            className="bg-transparent border text-card-foreground rounded-none px-3.5 py-3 text-sm font-medium placeholder:text-muted-foreground focus:border-ring focus:ring-1 focus:ring-ring"
          />
        </div>

        <Button
          onClick={onCreate}
          disabled={isSubmitting}
          className="w-full h-[54px] bg-primary text-card-foreground border-transparent rounded-none font-medium text-[0.875rem] hover:bg-secondary transition-all active:scale-[0.97]"
        >
          <span>CONFIGURAR SUPLEMENTO</span>
        </Button>

        <div className="mt-8 p-5 bg-accent rounded-none border border flex gap-3">
          <Info size={18} className="text-card-foreground shrink-0 mt-0.5" />
          <p className="text-[0.8rem] text-muted-foreground font-medium leading-relaxed">
            O consumo configurado será a base para o cálculo de romaneio de carga semanal.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
