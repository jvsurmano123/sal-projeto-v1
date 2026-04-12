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
    <nav className="transfer-stepper" aria-label="Progresso do wizard" style={{ marginBottom: '24px' }}>
      {/* Stepper circles */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          flexWrap: 'wrap',
        }}
      >
        {steps.map((step, index) => {
          const isCompleted = completedSteps.includes(index);
          const isCurrent = index === currentStep;

          return (
            <React.Fragment key={index}>
              {/* Connector line */}
              {index > 0 && (
                <div
                  style={{
                    width: '32px',
                    height: '3px',
                    borderRadius: '2px',
                    background: completedSteps.includes(index - 1)
                      ? 'var(--accent, #2E7D32)'
                      : 'var(--border, #E0E0E0)',
                    flexShrink: 0,
                    transition: 'background 0.3s ease',
                  }}
                />
              )}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div
                  role="status"
                  aria-label={`Etapa ${index + 1}${
                    isCompleted ? ' concluída' : isCurrent ? ' atual' : ''
                  }`}
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '16px',
                    fontWeight: 700,
                    background: isCompleted
                      ? 'var(--accent, #2E7D32)'
                      : isCurrent
                        ? 'var(--accent, #2E7D32)'
                        : 'var(--bg-secondary, #F5F5F5)',
                    color: isCompleted || isCurrent ? 'white' : 'var(--text-muted, #9E9E9E)',
                    border: isCurrent
                      ? '3px solid var(--accent, #2E7D32)'
                      : '2px solid var(--border, #E0E0E0)',
                    transition: 'all 0.2s ease',
                    flexShrink: 0,
                    boxShadow: isCurrent ? '0 2px 8px rgba(46, 125, 50, 0.25)' : 'none',
                  }}
                >
                  {isCompleted ? '\u2713' : index + 1}
                </div>
                {/* Labels — hidden on mobile via CSS, visible on desktop */}
                <div
                  className="stepper-labels"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    minWidth: '0',
                  }}
                >
                  <span
                    style={{
                      fontSize: '14px',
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
                        fontSize: '12px',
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
      {/* Step counter */}
      <div
        style={{
          textAlign: 'center',
          marginTop: '14px',
          fontSize: '13px',
          fontWeight: 600,
          color: 'var(--text-secondary)',
          background: 'var(--bg-secondary, #F5F5F5)',
          padding: '6px 12px',
          borderRadius: '8px',
          display: 'inline-block',
          width: 'auto',
          marginLeft: 'auto',
          marginRight: 'auto',
        }}
      >
        Etapa {currentStep + 1} de {steps.length}
      </div>
    </nav>
  );
};

export default WizardStepper;
