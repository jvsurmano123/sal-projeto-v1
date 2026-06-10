import React from 'react';
import { MapPin, ClipboardCheck, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export type TransferWizardPhase = 'origin' | 'destination' | 'review' | 'result';

interface TransferStepperProps {
  currentStep: TransferWizardPhase;
}

interface StepDef {
  key: TransferWizardPhase;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const STEPS: StepDef[] = [
  { key: 'origin', label: 'Origem', icon: MapPin },
  { key: 'destination', label: 'Destino', icon: ClipboardCheck },
  { key: 'review', label: 'Revisão', icon: CheckCircle },
];

const STEP_HINTS: Record<TransferWizardPhase, string> = {
  origin: 'Escolha o pasto de origem',
  destination: 'Defina para onde o lote vai',
  review: 'Confira os dados e confirme',
  result: 'Operação concluída',
};

export const TransferStepper: React.FC<TransferStepperProps> = ({ currentStep }) => {
  const currentIndex = STEPS.findIndex((s) => s.key === currentStep);
  const hintText = STEP_HINTS[currentStep];

  return (
    <div className="flex flex-col items-center gap-2 py-4">
      <div className="flex items-center justify-center gap-2">
        {STEPS.map((step, i) => {
          const isActive = i === currentIndex;
          const isComplete = i < currentIndex;
          const Icon = step.icon;
          return (
            <React.Fragment key={step.key}>
              {i > 0 && (
                <div
                  className={cn(
                    'h-0.5 w-8 transition-colors duration-300',
                    isComplete ? 'bg-[#c9e265]' : 'bg-border'
                  )}
                  aria-hidden="true"
                />
              )}
              <div
                className={cn(
                  'flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-300',
                  isActive && 'bg-[#080706] text-[#c9e265] shadow-sm',
                  isComplete && 'bg-[#c9e265]/10 text-[#c9e265]',
                  !isActive && !isComplete && 'text-muted-foreground'
                )}
                aria-current={isActive ? 'step' : undefined}
              >
                <Icon size={16} />
                <span>{step.label}</span>
              </div>
            </React.Fragment>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {hintText}
      </p>
    </div>
  );
};
