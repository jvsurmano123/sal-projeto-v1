import React, { useState, useEffect, useCallback } from 'react';
import { validarQuantidade } from '../../utils/validation';
import ValidationMessage from '../common/ValidationMessage';

interface QuantityInputProps {
  value: number;
  onChange: (value: number) => void;
  maxAvailable: number;
  label?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  onBlur?: () => void;
}

const QuantityInput: React.FC<QuantityInputProps> = ({
  value,
  onChange,
  maxAvailable,
  label = 'Quantidade',
  disabled = false,
  autoFocus = false,
  onBlur: onBlurProp,
}) => {
  const [inputValue, setInputValue] = useState(value > 0 ? String(value) : '');
  const [validation, setValidation] = useState<{
    valid: boolean;
    errors: string[];
  } | null>(null);

  useEffect(() => {
    if (value > 0) {
      setInputValue(String(value));
    } else {
      setInputValue('');
    }
  }, [value]);

  const validate = useCallback(
    (val: number) => {
      if (val === 0 && inputValue === '') {
        setValidation(null);
        return;
      }
      const result = validarQuantidade(val, maxAvailable);
      setValidation(result);
    },
    [maxAvailable, inputValue]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, '');
    setInputValue(raw);
    const num = parseInt(raw, 10);
    if (!isNaN(num) && num > 0) {
      onChange(num);
      validate(num);
    } else {
      onChange(0);
      setValidation(null);
    }
  };

  const handleBlur = () => {
    if (inputValue) {
      const num = parseInt(inputValue, 10);
      if (!isNaN(num)) {
        validate(num);
      }
    }
    onBlurProp?.();
  };

  return (
    <div className="quantity-input-wrapper-modern">
      {label && <label className="quantity-label-modern">{label}</label>}
      <div className="input-control-group">
        <button
          type="button"
          onClick={() => {
            const num = (value || 0) - 1;
            if (num >= 0) {
              onChange(num);
              validate(num);
            }
          }}
          disabled={disabled || value <= 0}
          className="adjust-btn minus"
        >
          -
        </button>
        
        <div className="input-field-container">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={inputValue}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={disabled}
            autoFocus={autoFocus}
            className={`modern-qty-input ${validation?.valid === false ? 'invalid' : ''}`}
          />
          <div className="max-indicator">
            / {maxAvailable}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            const num = (value || 0) + 1;
            if (num <= maxAvailable) {
              onChange(num);
              validate(num);
            }
          }}
          disabled={disabled || value >= maxAvailable}
          className="adjust-btn plus"
        >
          +
        </button>
      </div>
      
      {validation && validation.errors.length > 0 && (
         <div className="qty-error-balloon">
            {validation.errors[0]}
         </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        .quantity-input-wrapper-modern {
          display: flex;
          flex-direction: column;
          gap: 8px;
          user-select: none;
        }

        .quantity-label-modern {
          font-size: 0.7rem;
          font-weight: 800;
          color: var(--text-secondary);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .input-control-group {
          display: flex;
          align-items: center;
          background: var(--main-bg);
          border: 1px solid var(--glass-border);
          border-radius: 16px;
          padding: 4px;
          height: 60px;
          box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);
        }

        [data-theme="dark"] .input-control-group {
           background: rgba(0,0,0,0.2);
        }

        .adjust-btn {
          width: 52px;
          height: 100%;
          background: var(--white);
          border: 1px solid var(--glass-border);
          border-radius: 12px;
          color: var(--primary-dark);
          font-size: 1.5rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
          box-shadow: 0 2px 8px rgba(0,0,0,0.05);
        }

        [data-theme="dark"] .adjust-btn {
          background: var(--card-bg);
          color: white;
        }

        .adjust-btn:hover:not(:disabled) {
          transform: scale(1.05);
          border-color: var(--primary-neon);
          color: var(--primary-neon);
        }

        .adjust-btn:active:not(:disabled) {
          transform: scale(0.95);
        }

        .adjust-btn:disabled {
          opacity: 0.3;
          cursor: not-allowed;
          filter: grayscale(1);
        }

        .input-field-container {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          position: relative;
        }

        .modern-qty-input {
          width: 100%;
          background: transparent;
          border: none;
          text-align: center;
          font-size: 1.5rem;
          font-weight: 900;
          color: var(--text-primary);
          padding: 0;
          font-family: var(--font-display);
        }

        .modern-qty-input:focus {
          outline: none;
        }

        .max-indicator {
          font-size: 0.65rem;
          font-weight: 800;
          color: var(--text-secondary);
          opacity: 0.7;
          margin-top: -4px;
        }

        .qty-error-balloon {
          font-size: 0.75rem;
          color: #ff4757;
          font-weight: 600;
          text-align: center;
          animation: shake 0.4s ease-in-out;
        }

        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-4px); }
          75% { transform: translateX(4px); }
        }
      `}} />
    </div>
  );
};

export default QuantityInput;
