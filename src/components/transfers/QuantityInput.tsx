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
    <div className="quantity-input-wrapper">
      <label className="quantity-label">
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
          className={`quantity-input ${
            validation?.valid === false
              ? 'quantity-input-invalid'
              : validation?.valid === true
                ? 'quantity-input-valid'
                : ''
          }`}
        />
        <span className="quantity-available-text">
          de {maxAvailable}
        </span>
      </div>
      {validation && validation.errors.length > 0 && (
        <ValidationMessage
          tipo="erro"
          problema={`Máximo: ${maxAvailable} animais`}
          causa="O valor informado não pode ser aplicado."
          acao={`Insira um valor entre 1 e ${maxAvailable}.`}
        />
      )}
    </div>
  );
};

export default QuantityInput;
