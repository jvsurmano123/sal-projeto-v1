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
      {/* Step counter (antes da trilha) */}
      <div
        className="transfer-stepper-counter"
        style={{
          textAlign: 'center',
          marginTop: '0',
          marginBottom: '10px',
          fontSize: '13px',
          fontWeight: 600,
          color: 'var(--primary-dark)',
          background: 'var(--bg-secondary, #F5F5F5)',
          padding: '6px 12px',
          borderRadius: '8px',
          display: 'inline-block',
          width: 'auto',
          marginLeft: 'auto',
          marginRight: 'auto',
        }}
      >
        {steps[currentStep]?.label ?? `Etapa ${currentStep + 1}`}
      </div>

      {/* Stepper circles */}
      <div
        className="transfer-stepper-track"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          flexWrap: 'nowrap',
          width: '100%',
          overflow: 'hidden',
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
                  className="transfer-stepper-connector"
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
                className="transfer-stepper-step"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  minWidth: 0,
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
                    className="stepper-label-title"
                    style={{
                      fontSize: '14px',
                      fontWeight: 700,
                      color: isCurrent
                        ? 'var(--text-primary)'
                        : 'var(--text-secondary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {step.label}
                  </span>
                  {step.description && (
                    <span
                      className="stepper-label-description"
                      style={{
                        fontSize: '12px',
                        color: 'var(--text-secondary)',
                        opacity: 0.7,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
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
      <style>{`
        .transfer-stepper-step {
          flex: 1 1 0;
        }
        .transfer-stepper-connector {
          flex: 1 1 18px;
          min-width: 16px;
        }
        .stepper-labels {
          max-width: 100%;
        }

        @media (max-width: 1024px) {
          .transfer-stepper-track {
            gap: 4px !important;
          }
          .transfer-stepper-step {
            gap: 6px !important;
          }
          .transfer-stepper-step > div[role="status"] {
            width: clamp(30px, 8vw, 40px) !important;
            height: clamp(30px, 8vw, 40px) !important;
            font-size: clamp(12px, 3.2vw, 15px) !important;
            border-width: 2px !important;
          }
          .transfer-stepper-connector {
            min-width: 10px;
            height: 2px !important;
          }
          .stepper-label-title {
            font-size: clamp(10px, 2.8vw, 13px) !important;
          }
          .stepper-label-description {
            font-size: clamp(9px, 2.4vw, 11px) !important;
          }
          .transfer-stepper-counter {
            font-size: 12px !important;
            padding: 5px 10px !important;
            margin-top: 0 !important;
            margin-bottom: 8px !important;
          }
        }

        @media (max-width: 768px) {
          .transfer-stepper-track {
            justify-content: flex-start !important;
            overflow-x: auto !important;
            overflow-y: visible !important;
            padding-bottom: 4px;
            -webkit-overflow-scrolling: touch;
          }
          .transfer-stepper-step,
          .transfer-stepper-connector {
            flex: 0 0 auto !important;
          }
          .stepper-labels {
            min-width: max-content !important;
          }
          .stepper-label-title,
          .stepper-label-description {
            white-space: normal !important;
            overflow: visible !important;
            text-overflow: clip !important;
            line-height: 1.2 !important;
          }
        }
      `}</style>
    </nav>
  );
};

export default WizardStepper;
