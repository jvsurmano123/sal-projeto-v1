import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Button } from '../../../components/ui/button';
import { Package, Truck } from 'lucide-react';
import type { Farm } from '../../../types';

interface FarmSettingsFormProps {
  farm: Farm | null;
  editBagWeight: number;
  setEditBagWeight: (value: number) => void;
  editVehicleCapacity: number;
  setEditVehicleCapacity: (value: number) => void;
  onSave: () => void;
  isSubmitting: boolean;
}

export const FarmSettingsForm: React.FC<FarmSettingsFormProps> = ({
  farm,
  editBagWeight,
  setEditBagWeight,
  editVehicleCapacity,
  setEditVehicleCapacity,
  onSave,
  isSubmitting,
}) => {
  return (
    <Card className="border-border/40 bg-card">
      <CardHeader>
        <CardTitle className="text-lg font-bold text-foreground">
          Configurações Logísticas
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Ajuste os parâmetros de embalagem e frota da fazenda.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Peso padrão do saco */}
        <div className="space-y-2">
          <Label htmlFor="bag-weight" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <div className="flex items-center gap-2">
              <Package size={14} />
              Peso Padrão do Saco (KG)
            </div>
          </Label>
          <Input
            id="bag-weight"
            type="number"
            value={editBagWeight}
            onChange={(e) => setEditBagWeight(Number(e.target.value))}
            className="text-base font-semibold"
            min={1}
          />
        </div>

        {/* Capacidade do veículo */}
        <div className="space-y-2">
          <Label htmlFor="vehicle-capacity" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <div className="flex items-center gap-2">
              <Truck size={14} />
              Capacidade do Veículo (KG)
            </div>
          </Label>
          <Input
            id="vehicle-capacity"
            type="number"
            value={editVehicleCapacity}
            onChange={(e) => setEditVehicleCapacity(Number(e.target.value))}
            className="text-base font-semibold"
            min={1}
          />
        </div>

        {/* Nome da fazenda (read-only) */}
        {farm && (
          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Nome da Fazenda
            </Label>
            <p className="text-sm font-semibold text-foreground py-2">{farm.name}</p>
          </div>
        )}

        <Button
          onClick={onSave}
          disabled={isSubmitting}
          className="w-full rounded-full font-bold py-5"
        >
          {isSubmitting ? 'SALVANDO...' : 'SALVAR CONFIGURAÇÕES'}
        </Button>
      </CardContent>
    </Card>
  );
};
