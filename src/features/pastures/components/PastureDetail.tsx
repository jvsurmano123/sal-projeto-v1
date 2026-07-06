import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Pencil, Trash2, Plus, Droplet, X } from 'lucide-react';
import type { Lot, Pasture, Reservoir, Retiro, Supplement } from '@/types';

interface PastureDetailProps {
  pasture: Pasture;
  lot?: Lot;
  lots: Lot[];
  retiros: Retiro[];
  supplements: Supplement[];
  reservoirs: Reservoir[];
  editingLotId: string;
  isCreatingLot: boolean;
  newLotName: string;
  newLotCount: string;
  newLotSupplementId: string;
  newReservoirName: string;
  newReservoirCapacity: string;
  loading: boolean;
  onUpdatePasture: (pasture: Pasture) => void;
  onDeletePasture: () => void;
  onClose: () => void;
  onLotChange: (lotId: string) => void;
  onPastureChange: (pasture: Pasture) => void;
  onCreateLot: () => void;
  onToggleCreateLot: () => void;
  onNewLotNameChange: (v: string) => void;
  onNewLotCountChange: (v: string) => void;
  onNewLotSupplementIdChange: (v: string) => void;
  onCreateReservoir: () => void;
  onDeleteReservoir: (id: string) => void;
  onNewReservoirNameChange: (v: string) => void;
  onNewReservoirCapacityChange: (v: string) => void;
}

export const PastureDetail: React.FC<PastureDetailProps> = ({
  pasture,
  lots,
  retiros,
  supplements,
  reservoirs,
  editingLotId,
  isCreatingLot,
  newLotName,
  newLotCount,
  newLotSupplementId,
  newReservoirName,
  newReservoirCapacity,
  loading,
  onUpdatePasture,
  onDeletePasture,
  onClose,
  onLotChange,
  onPastureChange,
  onCreateLot,
  onToggleCreateLot,
  onNewLotNameChange,
  onNewLotCountChange,
  onNewLotSupplementIdChange,
  onCreateReservoir,
  onDeleteReservoir,
  onNewReservoirNameChange,
  onNewReservoirCapacityChange,
}) => {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const pastureReservoirs = reservoirs.filter(
    (r) => r.pasture_id === pasture.id
  );

  return (
    <>
      <Dialog open={!!pasture} onOpenChange={() => onClose()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto z-[1100]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil size={18} className="text-signal" />
              Editar Pasto Salvo
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Nome do pasto */}
            <div className="space-y-2">
              <Label>Nome do Pasto</Label>
              <Input
                placeholder="Nome do Pasto"
                value={pasture.name}
                onChange={(e) =>
                  onPastureChange({ ...pasture, name: e.target.value })
                }
              />
            </div>

            {/* Retiro */}
            <div className="space-y-2">
              <Label>Retiro de Lotação</Label>
              <Select
                value={pasture.retiro_id}
                onValueChange={(v) =>
                  onPastureChange({ ...pasture, retiro_id: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o Retiro..." />
                </SelectTrigger>
                <SelectContent className="z-[1200]">
                  {retiros.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Capacidade */}
            <div className="space-y-2">
              <Label>Quantidade de Cabeças / Cap. (UA)</Label>
              <Input type="number" placeholder="Cap. Média (UA)" value={pasture.capacity} onChange={(e) => onPastureChange({...pasture, capacity: Number(e.target.value)})} />
            </div>

            {/* ── Agronomic Fields ── */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Área Total (ha)</Label>
                <Input type="number" step="0.01" value={pasture.total_area_ha || ''} onChange={(e) => onPastureChange({...pasture, total_area_ha: parseFloat(e.target.value) || undefined})} className="h-10 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">AEE (%)</Label>
                <Input type="number" min="0" max="100" value={pasture.effective_area_pct ?? ''} onChange={(e) => onPastureChange({...pasture, effective_area_pct: parseFloat(e.target.value) || undefined})} className="h-10 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Espécie de Capim</Label>
                <select value={pasture.grass_type || ''} onChange={(e) => onPastureChange({...pasture, grass_type: e.target.value})}
                  className="w-full h-10 bg-transparent border border-border px-2.5 text-sm text-foreground focus:border-ring outline-none">
                  <option value="">Selecionar...</option>
                  <optgroup label="Cespitoso (touceira)">
                    <option value="brachiaria_brizantha">Brachiaria brizantha (Marandu)</option>
                    <option value="brachiaria_decumbens">Brachiaria decumbens</option>
                    <option value="panicum_maximum">Panicum maximum (Mombaça)</option>
                    <option value="panicum_maximum_tanzania">Panicum maximum (Tanzânia)</option>
                    <option value="andropogon_gayanus">Andropogon gayanus</option>
                  </optgroup>
                  <optgroup label="Decumbente">
                    <option value="brachiaria_humidicola">Brachiaria humidicola</option>
                    <option value="brachiaria_ruziziensis">Brachiaria ruziziensis</option>
                    <option value="cynodon_dactylon">Cynodon dactylon (Tifton 85)</option>
                    <option value="cynodon_nlemfuensis">Cynodon nlemfuensis (Estrela)</option>
                  </optgroup>
                  <optgroup label="Estolonífero">
                    <option value="paspalum_notatum">Paspalum notatum (Pensacola)</option>
                    <option value="axonopus_compressus">Axonopus compressus (Grama missioneira)</option>
                    <option value="stenotaphrum_secundatum">Stenotaphrum secundatum (Santo Agostinho)</option>
                  </optgroup>
                  <optgroup label="Misto">
                    <option value="misto_brachiaria_panicum">Brachiaria + Panicum</option>
                    <option value="misto_nativas">Campo nativo / diverso</option>
                  </optgroup>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Perfil de Crescimento</Label>
                <select value={pasture.grass_growth_profile || ''} onChange={(e) => onPastureChange({...pasture, grass_growth_profile: e.target.value})}
                  className="w-full h-10 bg-transparent border border-border px-2.5 text-sm text-foreground focus:border-ring outline-none">
                  <option value="">Selecionar...</option>
                  <option value="cespitoso">Cespitoso (touceira)</option>
                  <option value="decumbente">Decumbente (rasteiro)</option>
                  <option value="estolonifero">Estolonífero</option>
                  <option value="misto">Misto</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Área de Cocho (m²)</Label>
                <Input type="number" step="0.1" value={pasture.trough_area_m2 || ''} onChange={(e) => onPastureChange({...pasture, trough_area_m2: parseFloat(e.target.value) || undefined})} className="h-10 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Tipo de Aguada</Label>
                <select value={pasture.water_source_type || ''} onChange={(e) => onPastureChange({...pasture, water_source_type: e.target.value})}
                  className="w-full h-10 bg-transparent border border-border px-2.5 text-sm text-foreground focus:border-ring outline-none">
                  <option value="">Selecionar...</option>
                  <option value="natural">Natural (rio/açude)</option>
                  <option value="poco">Poço artesiano</option>
                  <option value="bebedouro">Bebedouro artificial</option>
                  <option value="caixa">Caixa d'água</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Nível de Infestação (1-5)</Label>
                <Input type="number" min="1" max="5" value={pasture.infestation_level ?? ''} onChange={(e) => onPastureChange({...pasture, infestation_level: parseInt(e.target.value) || undefined})} className="h-10 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Perfil de Invasoras</Label>
                <select value={pasture.weed_profile || ''} onChange={(e) => onPastureChange({...pasture, weed_profile: e.target.value})}
                  className="w-full h-10 bg-transparent border border-border px-2.5 text-sm text-foreground focus:border-ring outline-none">
                  <option value="">Selecionar...</option>
                  <option value="mole">Mole (folha larga)</option>
                  <option value="dura">Dura (gramínea invasora)</option>
                  <option value="mista">Mista (mole + dura)</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Tipo de Cerca</Label>
              <select value={pasture.fence_type || ''} onChange={(e) => onPastureChange({...pasture, fence_type: e.target.value})}
                className="w-full h-10 bg-transparent border border-border px-2.5 text-sm text-foreground focus:border-ring outline-none">
                <option value="">Selecionar...</option>
                <option value="arame_liso">Arame liso</option>
                <option value="arame_farpado">Arame farpado</option>
                <option value="eletrica">Cerca elétrica</option>
                <option value="mista">Mista (liso + elétrica)</option>
                <option value="sem_cerca">Sem cerca</option>
              </select>
            </div>

            {/* Lote associado */}
            <Card className="p-4">
              <div className="flex justify-between items-center mb-3">
                <Label className="font-semibold">Lote Associado</Label>
                {!isCreatingLot && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-signal text-xs font-bold"
                    onClick={onToggleCreateLot}
                  >
                    <Plus size={12} className="mr-1" /> Novo Lote
                  </Button>
                )}
              </div>

              {isCreatingLot ? (
                <div className="space-y-2 p-3 border border-dashed border-signal rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold">Criar Novo Lote</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={onToggleCreateLot}
                    >
                      <X size={14} />
                    </Button>
                  </div>
                  <Input
                    placeholder="Nome do Lote"
                    value={newLotName}
                    onChange={(e) => onNewLotNameChange(e.target.value)}
                    className="text-sm"
                  />
                  <Input
                    type="number"
                    placeholder="Nº de Cabeças"
                    value={newLotCount}
                    onChange={(e) => onNewLotCountChange(e.target.value)}
                    className="text-sm"
                  />
                  <Select
                    value={newLotSupplementId || 'none'}
                    onValueChange={(v) => onNewLotSupplementIdChange(v === 'none' ? '' : v)}
                  >
                    <SelectTrigger className="text-sm">
                      <SelectValue placeholder="Selecione o Suplemento (Opcional)" />
                    </SelectTrigger>
                    <SelectContent className="z-[1200]">
                      <SelectItem value="none">
                        Selecione o Suplemento (Opcional)
                      </SelectItem>
                      {supplements.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name} ({s.consumption_g_day}g/dia)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={onCreateLot}
                    disabled={loading}
                  >
                    Criar e Associar ao Pasto
                  </Button>
                </div>
              ) : (
                <>
                  <Select value={editingLotId || 'none'} onValueChange={(v) => onLotChange(v === 'none' ? '' : v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Nenhum lote associado" />
                    </SelectTrigger>
                    <SelectContent className="z-[1200]">
                      <SelectItem value="none">Nenhum lote associado</SelectItem>
                      {lots.map((l) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.name} ({l.animal_count} cabeças)
                          {l.pasture_id && l.id !== editingLotId
                            ? ' - Atualmente em outro pasto'
                            : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground mt-1.5">
                    *Selecione o Lote que se encontra fisicamente neste pasto no
                    momento.
                  </p>
                </>
              )}
            </Card>

            {/* Reservatórios */}
            <div className="space-y-3">
              <Label className="flex items-center gap-1.5">
                <Droplet size={14} /> Reservatórios (Cochos)
              </Label>
              <div className="space-y-2">
                {pastureReservoirs.map((res) => (
                  <div
                    key={res.id}
                    className="flex justify-between items-center p-3 border rounded-lg"
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-bold">{res.name}</span>
                      <span className="text-xs text-muted-foreground">
                        Capacidade: {res.capacity_kg} sacos
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive"
                      onClick={() => onDeleteReservoir(res.id)}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="Nome do Cocho"
                  value={newReservoirName}
                  onChange={(e) => onNewReservoirNameChange(e.target.value)}
                  className="text-sm flex-1"
                />
                <Input
                  type="number"
                  placeholder="Cap.(Sacos)"
                  value={newReservoirCapacity}
                  onChange={(e) =>
                    onNewReservoirCapacityChange(e.target.value)
                  }
                  className="text-sm w-24"
                />
                <Button size="icon" onClick={onCreateReservoir}>
                  <Plus size={16} />
                </Button>
              </div>
            </div>

            {/* Ações */}
            <div className="flex gap-3 pt-2">
              <Button
                className="flex-1"
                onClick={() => onUpdatePasture(pasture)}
                disabled={loading}
              >
                Salvar Alterações
              </Button>
              <Button
                variant="destructive"
                size="icon"
                onClick={() => setShowDeleteDialog(true)}
                disabled={loading}
              >
                <Trash2 size={18} />
              </Button>
              <Button variant="outline" onClick={onClose} disabled={loading}>
                Cancelar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir pasto?</AlertDialogTitle>
            <AlertDialogDescription>
              Deseja excluir o pasto <strong>{pasture.name}</strong>? Lotes
              associados serão desvinculados. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowDeleteDialog(false);
                onDeletePasture();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
