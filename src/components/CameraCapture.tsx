import React, { useState, useRef } from 'react';
import { Camera, RefreshCw, Check } from 'lucide-react';

interface CameraCaptureProps {
  onCapture: (base64String: string) => void;
  label: string;
}

const CameraCapture: React.FC<CameraCaptureProps> = ({ onCapture, label }) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // VALIDATION: Block photos taken more than 15 minutes ago to ensure real-time capture
    const fifteenMinutesAgo = Date.now() - 15 * 60 * 1000;
    if (file.lastModified && file.lastModified < fifteenMinutesAgo) {
      alert('⚠️ Erro: A foto deve ser tirada no momento (não é permitido usar fotos antigas da galeria). Por favor, use a câmera.');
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
    <div className="camera-capture-container" style={{ margin: '16px 0' }}>
      <p style={{
        margin: '0 0 8px 0', 
        fontSize: '0.95rem',
        fontWeight: 600,
        color: 'var(--text-primary)'
      }}>
        {label}
      </p>

      {!previewUrl ? (
        <div 
          onClick={() => inputRef.current?.click()}
          style={{
            border: '2px dashed var(--border-color)',
            borderRadius: '12px',
            padding: '32px 16px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            background: 'var(--surface-color)',
            transition: 'all 0.2s ease'
          }}
        >
          <Camera size={32} color="var(--primary-color)" style={{ marginBottom: '8px' }} />
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Tocar para Tirar Foto
          </span>
        </div>
      ) : (
        <div style={{ position: 'relative', borderRadius: '12px', overflow: 'hidden' }}>
          <img 
            src={previewUrl} 
            alt="Preview" 
            style={{ width: '100%', height: 'auto', display: 'block' }} 
          />
          <div style={{
            position: 'absolute',
            bottom: 0, left: 0, right: 0,
            background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent)',
            padding: '32px 16px 16px',
            display: 'flex',
            justifyContent: 'space-between'
          }}>
            <button 
              onClick={handleRetake}
              style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                background: 'rgba(255,255,255,0.2)',
                backdropFilter: 'blur(4px)',
                border: 'none', borderRadius: '20px',
                padding: '8px 16px', color: 'white',
                fontWeight: 600, cursor: 'pointer'
              }}
            >
              <RefreshCw size={16} /> Refazer
            </button>
            <div style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                background: 'var(--primary-color)',
                border: 'none', borderRadius: '20px',
                padding: '8px 16px', color: 'white',
                fontWeight: 600
              }}>
              <Check size={16} /> Capturado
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
      />
    </div>
  );
};

export default CameraCapture;
