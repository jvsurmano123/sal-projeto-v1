import React from 'react';

interface WizardStep {
  label: string;
  description?: string;
}

interface WizardStepperProps {
  steps: WizardStep[];
  currentStep: number;
  completedSteps?: number[];
}

const WizardStepper: React.FC<WizardStepperProps> = ({
  steps,
  currentStep,
  completedSteps = [],
}) => {
  return (
    <nav aria-label="Progresso do wizard" style={{ marginBottom: '32px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        {steps.map((step, index) => {
          const isCompleted = completedSteps.includes(index);
          const isCurrent = index === currentStep;

          return (
            <React.Fragment key={index}>
              {index > 0 && (
                <div
                  style={{
                    width: '40px',
                    height: '2px',
                    background:
                      completedSteps.includes(index - 1)
                        ? 'var(--primary-neon)'
                        : 'var(--glass-border)',
                    flexShrink: 0,
                  }}
                />
              )}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div
                  role="status"
                  aria-label={`Etapa ${index + 1}${
                    isCompleted ? ' concluída' : isCurrent ? ' atual' : ''
                  }`}
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1rem',
                    fontWeight: 700,
                    background: isCompleted
                      ? 'var(--primary-neon)'
                      : isCurrent
                      ? 'var(--primary-dark)'
                      : 'var(--card-bg)',
                    color: isCompleted || isCurrent ? 'white' : 'var(--text-secondary)',
                    border: isCurrent
                      ? '3px solid var(--primary-neon)'
                      : '2px solid var(--glass-border)',
                    transition: 'all 0.2s ease',
                    flexShrink: 0,
                  }}
                >
                  {isCompleted ? '✓' : index + 1}
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    minWidth: '0',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      color: isCurrent
                        ? 'var(--text-primary)'
                        : 'var(--text-secondary)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {step.label}
                  </span>
                  {step.description && (
                    <span
                      style={{
                        fontSize: '0.7rem',
                        color: 'var(--text-secondary)',
                        opacity: 0.7,
                      }}
                    >
                      {step.description}
                    </span>
                  )}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
      <div
        style={{
          textAlign: 'center',
          marginTop: '12px',
          fontSize: '0.75rem',
          fontWeight: 600,
          color: 'var(--text-secondary)',
        }}
      >
        Etapa {currentStep + 1} de {steps.length}
      </div>
    </nav>
  );
};

export default WizardStepper;
