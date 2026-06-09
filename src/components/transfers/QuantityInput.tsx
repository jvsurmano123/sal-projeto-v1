import React, { useState, useEffect, useCallback } from 'react';
import { validarQuantidade } from '../../utils/validation';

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
    <div className="flex flex-col gap-2 select-none">
      {label && (
        <label className="text-[0.7rem] font-extrabold text-[#c8c7c2] uppercase tracking-widest">
          {label}
        </label>
      )}
      <div className="flex items-center bg-[var(--main-bg)] dark:bg-black/20 border border-[var(--glass-border)] rounded-2xl p-1 h-[60px] shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)]">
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
          className="w-[52px] h-full bg-white dark:bg-[var(--card-bg)] dark:text-white border border-[var(--glass-border)] rounded-xl text-[var(--primary-dark)] text-1.5rem font-bold flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 hover:border-[#c9e265] hover:text-[#c9e265] active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed disabled:grayscale shadow-[0_2px_8px_rgba(0,0,0,0.05)]"
        >
          -
        </button>

        <div className="flex-1 flex flex-col items-center justify-center relative">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={inputValue}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={disabled}
            autoFocus={autoFocus}
            className={`w-full bg-transparent border-none text-center text-1.5rem font-black text-white p-0 font-[var(--font-display)] focus:outline-none ${
              validation?.valid === false ? 'text-[#ff4757]' : ''
            }`}
          />
          <div className="text-[0.65rem] font-extrabold text-[#c8c7c2] opacity-70 -mt-1">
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
          className="w-[52px] h-full bg-white dark:bg-[var(--card-bg)] dark:text-white border border-[var(--glass-border)] rounded-xl text-[var(--primary-dark)] text-1.5rem font-bold flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 hover:border-[#c9e265] hover:text-[#c9e265] active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed disabled:grayscale shadow-[0_2px_8px_rgba(0,0,0,0.05)]"
        >
          +
        </button>
      </div>

      {validation && validation.errors.length > 0 && (
        <div className="text-[0.75rem] text-[#ff4757] font-semibold text-center animate-[shake_0.4s_ease-in-out]">
          {validation.errors[0]}
        </div>
      )}
    </div>
  );
};

export default QuantityInput;
