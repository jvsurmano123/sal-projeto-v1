import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import type { Profile, Farm, Retiro } from '@/types';
import DeliverySchedule from './DeliverySchedule';

interface DeliveryReportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: Profile | null;
  farm: Farm | null;
  retiros: Retiro[];
  lots: any[];
  pastures: any[];
}

/**
 * DeliveryReportModal — Modal de relatório de distribuição usando Dialog shadcn.
 *
 * Substitui o modal-overlay customizado do Dashboard original.
 * DialogContent com max-w-[900px], max-h-[90vh], overflow-y-auto.
 * Zero inline styles — tudo Tailwind.
 */
export const DeliveryReportModal: React.FC<DeliveryReportModalProps> = ({
  open,
  onOpenChange,
  profile,
  farm,
  retiros,
  lots,
  pastures,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[900px] w-[95%] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-extrabold text-foreground">
            Relatório de Distribuição
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground font-medium">
            Configure e gere o PDF da escala semanal.
          </DialogDescription>
        </DialogHeader>

        <DeliverySchedule
          profile={profile}
          farm={farm}
          retiros={retiros}
          lots={lots}
          pastures={pastures}
        />
      </DialogContent>
    </Dialog>
  );
};
