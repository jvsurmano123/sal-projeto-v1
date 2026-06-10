import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
} from '@/components/ui/alert-dialog';
import { Edit2, Trash2, TrendingUp } from 'lucide-react';
import type { Lot } from '@/types';

interface LotCardProps {
  lot: Lot & { pastures?: { name: string; retiro_id: string }; supplements?: { name: string; consumption_g_day: number } };
  onEdit: (lot: Lot) => void;
  onDelete: (lotId: string) => void;
}

export const LotCard: React.FC<LotCardProps> = ({ lot, onEdit, onDelete }) => {
  const [showAlert, setShowAlert] = useState(false);

  const pasture = lot.pastures;
  const supplement = lot.supplements;

  const weeklyConsumption = ((lot.animal_count * (supplement?.consumption_g_day || 0) * 7) / 1000).toFixed(1);

  const handleDelete = () => {
    onDelete(lot.id);
    setShowAlert(false);
  };

  return (
    <>
      <Card className="bg-[#13110e] border-[#ffffff29] rounded-[24px] p-5 shadow-[inset_0_1px_#ffffff0a,0_24px_48px_-32px_#000c] hover:shadow-[inset_0_1px_#ffffff0f,0_40px_80px_-24px_#000000b3] transition-shadow duration-300">
        {/* Header: Nome + Ações */}
        <div className="flex justify-between items-start gap-3 mb-4">
          <h4 className="text-[0.95rem] font-extrabold text-[#fafafa] leading-tight break-words">
            {lot.name}
          </h4>
          <div className="flex gap-2 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(lot)}
              className="h-8 w-8 text-[#9a9994] hover:text-[#fafafa] hover:bg-[#1c1a16] rounded-[10px]"
              title="Editar"
            >
              <Edit2 size={16} />
            </Button>
            <AlertDialog open={showAlert} onOpenChange={setShowAlert}>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-[#f9423d] hover:text-[#f9423d] hover:bg-[#f9423d]/10 rounded-[10px]"
                  title="Excluir"
                >
                  <Trash2 size={16} />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="bg-[#13110e] border-[#ffffff29] text-[#fafafa]">
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-[#fafafa] text-lg font-bold">
                    Excluir Lote
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-[#9a9994]">
                    Tem certeza que deseja excluir o lote &quot;{lot.name}&quot;? Esta ação não pode ser desfeita.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="border-[#ffffff29] text-[#fafafa] bg-transparent hover:bg-[#1c1a16] hover:text-[#fafafa] rounded-full">
                    Cancelar
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDelete}
                    className="bg-[#f9423d] text-[#fafafa] hover:bg-[#f9423d]/80 rounded-full"
                  >
                    Excluir
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* Grid de informações */}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[0.8rem]">
          {/* Localização */}
          <div className="col-span-2">
            <dt className="text-[0.65rem] font-semibold text-[#9a9994] uppercase tracking-[0.06em] mb-1.5">
              Localização
            </dt>
            <dd className="flex items-center gap-2 m-0">
              <div className="w-1.5 h-1.5 rounded-full bg-[#c9e265] shrink-0" />
              <span className="font-semibold text-[#fafafa] text-[0.9rem]">
                {pasture?.name || '---'}
              </span>
            </dd>
          </div>

          {/* População */}
          <div>
            <dt className="text-[0.65rem] font-semibold text-[#9a9994] uppercase tracking-[0.06em] mb-1.5">
              Pop.
            </dt>
            <dd className="font-bold text-[#fafafa] text-[0.9rem] m-0">
              {lot.animal_count} <span className="font-normal opacity-60">cab</span>
            </dd>
          </div>

          {/* Criado em */}
          <div>
            <dt className="text-[0.65rem] font-semibold text-[#9a9994] uppercase tracking-[0.06em] mb-1.5">
              Criado em
            </dt>
            <dd className="font-bold text-[#fafafa] text-[0.9rem] m-0">
              {lot.created_at ? new Date(lot.created_at).toLocaleDateString('pt-BR') : '---'}
            </dd>
          </div>

          {/* Demanda 7d */}
          <div>
            <dt className="text-[0.65rem] font-semibold text-[#9a9994] uppercase tracking-[0.06em] mb-1.5">
              Demanda (7d)
            </dt>
            <dd className="flex items-center gap-1.5 text-[#c9e265] font-extrabold text-[0.9rem] m-0">
              <TrendingUp size={14} aria-hidden />
              {weeklyConsumption} kg
            </dd>
          </div>

          {/* Estratégia (Suplemento) */}
          <div className="col-span-2">
            <dt className="text-[0.65rem] font-semibold text-[#9a9994] uppercase tracking-[0.06em] mb-1.5">
              Estratégia
            </dt>
            <dd className="m-0">
              <Badge className="bg-[#1c1a16] text-[#c8c7c2] border-transparent rounded-full px-2.5 py-0.5 text-[0.75rem] font-bold shadow-[0_8px_24px_-8px_#0009]">
                {supplement?.name || 'Não definido'}
              </Badge>
            </dd>
          </div>
        </dl>
      </Card>
    </>
  );
};
