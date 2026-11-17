import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Button } from '../../../components/ui/button';
import { Package, Truck } from 'lucide-react';
import { useBreeds } from '../hooks/useBreeds';
import { X } from 'lucide-react';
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
  const [newBreedName, setNewBreedName] = React.useState('');
  const { breeds, loading: breedsLoading, createBreed, deleteBreed } = useBreeds(farm?.id || '');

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

        {/* Raças cadastradas */}
        <div className="space-y-3">
          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Raças da Fazenda
          </Label>

          {breeds.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {breeds.map((breed) => (
                <span
                  key={breed.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-secondary text-foreground text-sm font-medium rounded-[3px] border border-border"
                >
                  {breed.name}
                  <button
                    onClick={() => { deleteBreed(breed.id).catch(() => { /* toast já exibido */ }); }}
                    className="text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <X size={14} />
                  </button>
                </span>
              ))}
            </div>
          )}

          {!breedsLoading && breeds.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhuma raça cadastrada.</p>
          )}

          <div className="flex gap-2">
            <Input
              type="text"
              value={newBreedName}
              onChange={(e) => setNewBreedName(e.target.value)}
              placeholder="Nome da raça (ex: Nelore)"
              className="text-sm"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newBreedName.trim()) {
                  createBreed(newBreedName).then(() => setNewBreedName('')).catch(() => { /* toast já exibido */ });
                }
              }}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={!newBreedName.trim()}
              onClick={async () => {
                try {
                  await createBreed(newBreedName);
                  setNewBreedName('');
                } catch {
                  /* toast já exibido pelo hook */
                }
              }}
              className="shrink-0 font-bold text-xs"
            >
              ADICIONAR
            </Button>
          </div>
        </div>

        <Button
          onClick={onSave}
          disabled={isSubmitting}
          className="w-full rounded-none font-bold py-5"
        >
          {isSubmitting ? 'SALVANDO...' : 'SALVAR CONFIGURAÇÕES'}
        </Button>
      </CardContent>
    </Card>
  );
};
