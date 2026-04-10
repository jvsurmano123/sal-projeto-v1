import React, { useState, useRef } from 'react';
import { Camera, RefreshCw, Check } from 'lucide-react';
import { useToast } from '../hooks/useToast';

interface CameraCaptureProps {
  onCapture: (base64String: string | null) => void;
  label: string;
  initialValue?: string | null;
}

const CameraCapture: React.FC<CameraCaptureProps> = ({ onCapture, label, initialValue }) => {
  const { showToast } = useToast();
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialValue || null);
  const inputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (initialValue !== undefined) {
      setPreviewUrl(initialValue);
    }
  }, [initialValue]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // VALIDATION: Block photos taken more than 15 minutes ago to ensure real-time capture
    const fifteenMinutesAgo = Date.now() - 15 * 60 * 1000;
    if (file.lastModified && file.lastModified < fifteenMinutesAgo) {
      showToast('A foto deve ser tirada no momento (não use galeria).', 'error');
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    // Convert file to base64 for preview and local storage
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      setPreviewUrl(result);
      onCapture(result);
    };
    reader.readAsDataURL(file);
  };

  const handleRetake = () => {
    setPreviewUrl(null);
    if (inputRef.current) {
      inputRef.current.value = ''; // clear input
      inputRef.current.click();
    }
  };

  return (
    <div className="camera-capture-container" style={{ margin: '8px 0' }} role="region" aria-label={label}>
      <p style={{
        margin: '0 0 8px 0', 
        fontSize: '0.8rem',
        fontWeight: 800,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        color: 'var(--support-green)'
      }}>
        {label}
      </p>

      {!previewUrl ? (
        <div 
          onClick={() => inputRef.current?.click()}
          role="button"
          aria-label={`Tirar foto para ${label}`}
          style={{
            border: '2px dashed var(--glass-border)',
            borderRadius: '16px',
            padding: '24px 16px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            background: 'var(--main-bg)',
            transition: 'all 0.2s ease'
          }}
        >
          <Camera size={32} color="var(--primary-neon)" style={{ marginBottom: '8px' }} />
          <span style={{ color: 'var(--primary-dark)', fontSize: '0.85rem', fontWeight: 700 }}>
            Tocar para Tirar Foto
          </span>
        </div>
      ) : (
        <div style={{ position: 'relative', borderRadius: '16px', overflow: 'hidden', border: '1px solid var(--glass-border)' }}>
          <img 
            src={previewUrl} 
            alt={`Captura de ${label}`} 
            style={{ width: '100%', height: 'auto', display: 'block' }} 
          />
          <div style={{
            position: 'absolute',
            bottom: 0, left: 0, right: 0,
            background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent)',
            padding: '24px 16px 12px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <button 
              onClick={handleRetake}
              className="btn-primary"
              style={{
                background: 'rgba(255,255,255,0.2)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255,255,255,0.3)',
                padding: '8px 16px', color: 'white',
                fontSize: '0.75rem'
              }}
            >
              <RefreshCw size={14} /> Refazer
            </button>
            <div style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                background: 'var(--primary-neon)',
                borderRadius: '20px',
                padding: '8px 16px', color: 'white',
                fontWeight: 800,
                fontSize: '0.75rem'
              }}>
              <Check size={14} /> Capturado
            </div>
          </div>
        </div>
      )}

      {/* Hidden file input configured to use the device's camera when possible */}
      <input
        type="file"
        accept="image/*"
        capture="environment"
        ref={inputRef}
        onChange={handleFileChange}
        style={{ display: 'none' }}
        aria-hidden="true"
      />
    </div>
  );
};

export default CameraCapture;
