import React, { useState } from 'react';
import { Card, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Checkbox } from '../../../components/ui/checkbox';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../../../components/ui/alert-dialog';
import { MapPin, Package, AlertCircle, CheckCircle2, Trash2, Warehouse, MessageSquare } from 'lucide-react';
import type { Farm } from '../../../types';
import { pesoDoSacoDaFazenda, sacosDaEntrega } from '../utils/sacos';

interface DistributionCardProps {
  record: any;
  isSelected: boolean;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  isAdmin: boolean;
  farm: Farm | null;
}

export const DistributionCard: React.FC<DistributionCardProps> = ({
  record,
  isSelected,
  onToggle,
  onDelete,
  isAdmin,
  farm,
}) => {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const deliveryDate = new Date(record.delivery_date);
  // Sacos GRAVADOS na entrega (cocho + reservatório): não recalcula pelo peso atual do saco.
  const bags = sacosDaEntrega(record, pesoDoSacoDaFazenda(farm));

  return (
    <>
      <Card className={`flex flex-col gap-4 transition-colors ${isSelected ? 'border-primary border-2 bg-primary/5' : 'border-border/40 bg-card'}`}>
        <CardContent className="p-5">
          {/* Header: Pasto + Data */}
          <div className="flex justify-between items-start">
            <div className="flex gap-3 items-start">
              {isAdmin && (
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => onToggle(record.id)}
                  className="mt-1.5 h-5 w-5"
                />
              )}
              <div>
                <h3 className="text-lg font-extrabold tracking-wider text-foreground mb-1">
                  {record.pastureInfo?.name || 'Pasto Desconhecido'}
                </h3>
                <p className="flex items-center gap-1 text-xs text-muted-foreground font-bold">
                  <MapPin size={12} /> {record.retiroInfo?.name || 'Rota'}
                </p>
              </div>
            </div>
            <div className="flex gap-2 items-center">
              <div className="text-right">
                <p className="text-[0.65rem] font-extrabold uppercase text-foreground/60 tracking-[0.1em]">Data</p>
                <p className="text-sm font-extrabold text-foreground">{deliveryDate.toLocaleDateString()}</p>
                <p className="text-[0.7rem] text-primary font-semibold">
                  {deliveryDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
              {isAdmin && (
                <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-muted-foreground hover:bg-muted/10"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Excluir Lançamento?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Tem certeza que deseja excluir este lançamento permanentemente? Esta ação não pode ser desfeita.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => { onDelete(record.id); setShowDeleteDialog(false); }}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Excluir
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </div>

          {/* Sacos */}
          <div className="flex gap-3 mt-4">
            <div className="flex-1 bg-background p-3 rounded-xl flex items-center gap-3 border border-border/40">
              <div className="w-8 h-8 bg-gradient-to-br from-signal to-signal rounded-lg flex items-center justify-center">
                <Package size={16} className="text-primary-foreground" />
              </div>
              <div>
                <p className="text-[0.6rem] font-extrabold uppercase text-foreground tracking-[0.05em]">Abastecido</p>
                <p className="text-lg font-black text-foreground">
                  {bags} <small className="text-xs font-bold">sacos</small>
                </p>
              </div>
            </div>
          </div>

          {/* Detalhes */}
          <div className="flex flex-col gap-2 border-t border-b border-border/40 py-3 mt-4">
            {/* Qualidade do Cocho */}
            <div className="flex justify-between items-center">
              <span className="text-sm font-semibold text-foreground">Qualidade do Cocho</span>
              <div className={`flex items-center gap-1 text-xs font-extrabold ${
                record.cocho_quality === 'good' ? 'text-primary' :
                record.cocho_quality === 'bad' ? 'text-muted-foreground' : 'text-muted-foreground'
              }`}>
                {record.cocho_quality === 'good' ? <><CheckCircle2 size={14} /> BOA</> :
                 record.cocho_quality === 'bad' ? <><AlertCircle size={14} /> RUIM</> :
                 <span>N/A</span>}
              </div>
            </div>

            {/* Sacos no Cocho */}
            <div className="flex justify-between items-center">
              <span className="text-sm font-semibold text-foreground">Sacos no Cocho</span>
              <span className="text-xs font-extrabold text-foreground">{record.cocho_bags_added || 0} sacos</span>
            </div>

            {/* Reservatório */}
            {record.has_reservoir ? (
              <>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-semibold text-foreground flex items-center gap-1">
                    <Warehouse size={14} className="text-primary" /> Reservatório
                  </span>
                  <Badge variant="secondary" className="bg-primary/10 text-primary text-xs font-extrabold">SIM</Badge>
                </div>
                <div className="flex justify-between items-center pl-4">
                  <span className="text-xs text-muted-foreground">Antes do abastecimento</span>
                  <span className="text-xs font-bold text-foreground">{record.reservoir_bags_before || 0} sacos</span>
                </div>
                <div className="flex justify-between items-center pl-4">
                  <span className="text-xs text-muted-foreground">Adicionados</span>
                  <span className="text-xs font-bold text-foreground">{record.reservoir_bags_added || 0} sacos</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between items-center">
                <span className="text-sm font-semibold text-foreground">Reservatório</span>
                <span className="text-xs font-extrabold text-muted-foreground">Não possui</span>
              </div>
            )}
          </div>

          {/* Observação */}
          {record.notes && (
            <div className="flex gap-2.5 p-3 bg-muted/5 border border rounded-xl mt-3">
              <MessageSquare size={16} className="text-muted-foreground shrink-0 mt-0.5" />
              <div>
                <div className="text-[0.6rem] font-black text-muted-foreground uppercase tracking-[0.08em] mb-1">Observação</div>
                <div className="text-sm text-foreground font-semibold leading-relaxed whitespace-pre-wrap break-words">{record.notes}</div>
              </div>
            </div>
          )}

          {/* GPS Link */}
          {record.latitude && record.longitude && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${record.latitude},${record.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex items-center justify-center gap-2 w-full rounded-full bg-gradient-to-r from-signal to-signal px-4 py-3 text-sm font-black text-primary-foreground tracking-[0.05em] hover:opacity-90 transition-opacity no-underline"
            >
              <MapPin size={16} /> Ver no Mapa GPS
            </a>
          )}
        </CardContent>
      </Card>
    </>
  );
};
