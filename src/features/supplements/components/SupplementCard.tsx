import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Tag, Trash2 } from 'lucide-react';
import type { Supplement } from '@/types';

interface SupplementCardProps {
  supplement: Supplement;
  onDelete: (id: string) => void;
  isSubmitting: boolean;
}

export const SupplementCard: React.FC<SupplementCardProps> = ({ supplement, onDelete, isSubmitting }) => {
  const [open, setOpen] = useState(false);

  return (
    <Card className="bg-[#13110e] border border-[#ffffff29] rounded-[20px] p-6 transition-all hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] hover:border-[#c9e265] group">
      <CardContent className="p-0">
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-[42px] h-[42px] shrink-0 bg-[rgba(40,59,47,0.05)] rounded-xl flex items-center justify-center mt-0.5">
              <Tag size={18} className="text-[#13110e]" />
            </div>
            <h4 className="text-[1.1rem] font-extrabold text-[#fafafa] leading-tight break-words">
              {supplement.name}
            </h4>
          </div>
          
          <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 self-start mt-0.5 w-9 h-9 rounded-full text-[#f9423d] hover:bg-[rgba(249,66,61,0.1)]"
                aria-label={`Remover ${supplement.name}`}
              >
                <Trash2 size={18} />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-[#13110e] border border-[#ffffff29] rounded-[24px]">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-[#fafafa] text-lg font-bold">
                  Excluir suplemento?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-[#9a9994]">
                  Deseja realmente excluir <strong>{supplement.name}</strong>? Esta ação não pode ser desfeita.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="bg-transparent border border-[#ffffff29] text-[#fafafa] rounded-[9999px] hover:bg-[#1c1a16]">
                  Cancelar
                </AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => { onDelete(supplement.id); setOpen(false); }}
                  disabled={isSubmitting}
                  className="bg-[#f9423d] text-white rounded-[9999px] hover:bg-[#d32f2f]"
                >
                  {isSubmitting ? 'Excluindo...' : 'Excluir'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        <div>
          <p className="text-[0.7rem] font-extrabold text-[#c9e265] uppercase tracking-[0.05em] mb-1">
            Meta de Ingestão
          </p>
          <p className="text-[1.6rem] font-black text-[#fafafa]">
            {supplement.consumption_g_day}{' '}
            <span className="text-[0.85rem] font-medium opacity-50">g/cab/dia</span>
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
