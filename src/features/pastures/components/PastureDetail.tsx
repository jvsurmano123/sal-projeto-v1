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
                <SelectContent>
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
              <Input
                type="number"
                placeholder="Cap. Média (UA)"
                value={pasture.capacity}
                onChange={(e) =>
                  onPastureChange({
                    ...pasture,
                    capacity: Number(e.target.value),
                  })
                }
              />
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
                    <SelectContent>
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
                    <SelectContent>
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
