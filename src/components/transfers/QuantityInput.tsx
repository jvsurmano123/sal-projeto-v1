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
    <div style={{ width: '100%' }}>
      <label
        style={{
          display: 'block',
          fontSize: '14px',
          fontWeight: 600,
          color: 'var(--text-secondary, #616161)',
          marginBottom: '8px',
        }}
      >
        {label}
      </label>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={inputValue}
          onChange={handleChange}
          onBlur={handleBlur}
          disabled={disabled}
          autoFocus={autoFocus}
          aria-label={label}
          aria-invalid={validation?.valid === false}
          style={{
            width: '120px',
            height: '56px',
            textAlign: 'center',
            fontSize: '24px',
            fontWeight: 700,
            border: `2px solid ${
              validation?.valid === false
                ? 'var(--error, #C62828)'
                : validation?.valid === true
                  ? 'var(--success, #2E7D32)'
                  : 'var(--border, #E0E0E0)'
            }`,
            borderRadius: '8px',
            background: disabled
              ? 'var(--bg-secondary, #F5F5F5)'
              : 'var(--bg-primary, #FFFFFF)',
            color: 'var(--text-primary, #000000)',
            outline: 'none',
          }}
        />
        <span
          style={{
            fontSize: '14px',
            color: 'var(--text-muted, #9E9E9E)',
          }}
        >
          de {maxAvailable} disponveis
        </span>
      </div>
      {validation && validation.errors.length > 0 && (
        <ValidationMessage
          tipo="erro"
          problema={validation.errors[0]}
          causa={`O valor informado no pode ser aplicado.`}
          acao={`Insira um valor entre 1 e ${maxAvailable}.`}
        />
      )}
    </div>
  );
};

export default QuantityInput;
