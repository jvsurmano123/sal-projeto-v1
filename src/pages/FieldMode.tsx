import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { addPendingDistribution, syncPendingData } from '../lib/offlineSync';
import CameraCapture from '../components/CameraCapture';
import { MapPin, RefreshCw, Layers, CheckCircle2, ChevronLeft, Droplet } from 'lucide-react';
import type { Retiro, Pasture, Reservoir, Profile, Supplement } from '../types';

interface FieldModeProps {
  profile: Profile | null;
}

const FieldMode: React.FC<FieldModeProps> = ({ profile }) => {
  const [retiros, setRetiros] = useState<Retiro[]>([]);
  const [pastures, setPastures] = useState<Pasture[]>([]);
  const [reservoirs, setReservoirs] = useState<Reservoir[]>([]);
  const [supplements, setSupplements] = useState<Supplement[]>([]);
  
  const [selectedRetiro, setSelectedRetiro] = useState<Retiro | null>(null);
  const [selectedPasture, setSelectedPasture] = useState<Pasture | null>(null);
  
  // Fulfillment Form State
  const [amountBags, setAmountBags] = useState<number>(0);
  const [selectedSupplementId, setSelectedSupplementId] = useState<string>('');
  const [reservoirPhoto, setReservoirPhoto] = useState<string | null>(null);
  const [cochoPhoto, setCochoPhoto] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    // Monitor connection
    const handleOnline = () => {
      setIsOnline(true);
      syncPendingData();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial fetch, we assume the user loads this page before leaving Wi-Fi
    if (profile?.farm_id) {
      loadDataForOffline(profile.farm_id);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [profile]);

  const loadDataForOffline = async (farmId: string) => {
    try {
      const { data: rd } = await supabase.from('retiros').select('*').eq('farm_id', farmId).order('name');
      const { data: pd } = await supabase.from('pastures').select('*, retiros!inner(*)').eq('retiros.farm_id', farmId).order('name');
      const { data: resD } = await supabase.from('reservoirs').select('*');
      const { data: sd } = await supabase.from('supplements').select('*').eq('farm_id', farmId);

      if (rd) {
        setRetiros(rd);
        localStorage.setItem('offline_retiros', JSON.stringify(rd));
      }
      if (pd) {
        setPastures(pd);
        localStorage.setItem('offline_pastures', JSON.stringify(pd));
      }
      if (resD) {
        setReservoirs(resD);
        localStorage.setItem('offline_reservoirs', JSON.stringify(resD));
      }
      if (sd) {
        setSupplements(sd);
        localStorage.setItem('offline_supplements', JSON.stringify(sd));
      }
    } catch (err) {
      console.log('Failed to fetch live data, loading from cache...');
    } finally {
      // Always fallback to localStorage if they exist
      const cachedRetiros = localStorage.getItem('offline_retiros');
      const cachedPastures = localStorage.getItem('offline_pastures');
      const cachedReservoirs = localStorage.getItem('offline_reservoirs');
      const cachedSupplements = localStorage.getItem('offline_supplements');

      if (cachedRetiros) setRetiros(JSON.stringify(cachedRetiros) === 'undefined' ? [] : JSON.parse(cachedRetiros));
      if (cachedPastures) setPastures(JSON.stringify(cachedPastures) === 'undefined' ? [] : JSON.parse(cachedPastures));
      if (cachedReservoirs) setReservoirs(JSON.stringify(cachedReservoirs) === 'undefined' ? [] : JSON.parse(cachedReservoirs));
      if (cachedSupplements) setSupplements(JSON.stringify(cachedSupplements) === 'undefined' ? [] : JSON.parse(cachedSupplements));
    }
  };

  const handleSaveFulfillment = async () => {
    if (!selectedPasture || amountBags <= 0 || !selectedSupplementId) {
      alert('Preencha os campos obrigatórios (Quantidade e Produto)');
      return;
    }

    setIsSaving(true);
    try {
      const product = supplements.find(s => s.id === selectedSupplementId)?.name || 'Produto Não Encontrado';

      await addPendingDistribution({
        pasture_id: selectedPasture.id,
        retiro_name: selectedRetiro?.name,
        amount_bags: amountBags,
        product_name: product,
        date: new Date().toISOString(),
        reservoir_photo_base64: reservoirPhoto || undefined,
        cocho_photo_base64: cochoPhoto || undefined
      });

      alert('Lançamento salvo com sucesso!');
      
      // Reset form
      setSelectedPasture(null);
      setAmountBags(0);
      setSelectedSupplementId('');
      setReservoirPhoto(null);
      setCochoPhoto(null);
      
      // Auto-sync if online
      if (navigator.onLine) {
        syncPendingData();
      }

    } catch (err) {
      alert('Erro ao salvar lançamento locally.');
    } finally {
      setIsSaving(false);
    }
  };

  // Screen 1: Select Retiro
  if (!selectedRetiro) {
    return (
      <div className="reveal page-container" style={{ padding: '16px', maxWidth: '600px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <div>
            <h1 className="page-title" style={{ fontSize: '1.5rem' }}>Distribuição em Campo</h1>
            <p className="page-subtitle" style={{ fontSize: '0.9rem' }}>Modo Offline</p>
          </div>
          <div style={{ 
            display: 'flex', alignItems: 'center', gap: '6px', 
            background: isOnline ? 'rgba(118,171,61,0.1)' : 'rgba(255,100,100,0.1)', 
            padding: '4px 12px', borderRadius: '20px',
            color: isOnline ? 'var(--support-green)' : 'var(--accent-brown)',
            fontSize: '0.8rem', fontWeight: 700
          }}>
            {isOnline ? <CheckCircle2 size={14} /> : <RefreshCw size={14} />}
            {isOnline ? 'Online' : 'Offline'}
          </div>
        </div>

        <h3 className="text-overline" style={{ marginBottom: '16px', color: 'var(--support-green)' }}>1. SELECIONE A ROTA (RETIRO)</h3>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {retiros.map(retiro => (
            <button
              key={retiro.id}
              onClick={() => setSelectedRetiro(retiro)}
              style={{
                display: 'flex', alignItems: 'center', gap: '12px',
                background: 'var(--main-bg)', border: '1px solid var(--glass-border)',
                padding: '16px', borderRadius: '12px', cursor: 'pointer',
                textAlign: 'left', transition: 'all 0.2s', width: '100%'
              }}
            >
              <div style={{ background: 'var(--primary-dark)', padding: '10px', borderRadius: '8px' }}>
                <MapPin size={24} color="var(--primary-neon)" />
              </div>
              <div>
                <strong style={{ fontSize: '1.1rem', color: 'var(--primary-dark)' }}>{retiro.name}</strong>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {pastures.filter(p => p.retiro_id === retiro.id).length} pastos mapeados
                </p>
              </div>
            </button>
          ))}
          {retiros.length === 0 && (
            <div style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
              Nenhum retiro em cache. <br/>Conecte-se à internet para sincronizar.
            </div>
          )}
        </div>
      </div>
    );
  }

  // Screen 2: Select Pasture in Retiro
  if (!selectedPasture) {
    const routePastures = pastures.filter(p => p.retiro_id === selectedRetiro.id);
    
    return (
      <div className="reveal page-container" style={{ padding: '16px', maxWidth: '600px', margin: '0 auto' }}>
        <button 
          onClick={() => setSelectedRetiro(null)}
          style={{ 
            display: 'flex', alignItems: 'center', gap: '8px', 
            background: 'none', border: 'none', color: 'var(--primary-dark)', 
            fontWeight: 700, marginBottom: '24px', cursor: 'pointer', padding: 0
          }}
        >
          <ChevronLeft size={20} /> Voltar
        </button>

        <h1 className="page-title" style={{ fontSize: '1.5rem' }}>{selectedRetiro.name}</h1>
        <h3 className="text-overline" style={{ marginBottom: '16px', color: 'var(--support-green)' }}>2. ONDE VOCÊ VAI ABASTECER?</h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {routePastures.map(pasture => {
            const resCount = reservoirs.filter(r => r.pasture_id === pasture.id).length;
            return (
              <button
                key={pasture.id}
                onClick={() => setSelectedPasture(pasture)}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  background: 'var(--main-bg)', border: '1px solid var(--glass-border)',
                  padding: '16px', borderRadius: '12px', cursor: 'pointer',
                  textAlign: 'left', transition: 'all 0.2s', width: '100%'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ background: 'rgba(118,171,61,0.1)', padding: '10px', borderRadius: '8px' }}>
                    <Layers size={20} color="var(--primary-dark)" />
                  </div>
                  <div>
                    <strong style={{ fontSize: '1.1rem', color: 'var(--primary-dark)' }}>{pasture.name}</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--support-green)', fontSize: '0.85rem', fontWeight: 600 }}>
                  <Droplet size={14} /> {resCount} Cochos
                </div>
              </button>
            )
          })}
        </div>
      </div>
    );
  }

  // Screen 3: Fulfillment Form
  return (
    <div className="reveal page-container" style={{ padding: '16px', maxWidth: '600px', margin: '0 auto', paddingBottom: '100px' }}>
      <button 
        onClick={() => setSelectedPasture(null)}
        style={{ 
          display: 'flex', alignItems: 'center', gap: '8px', 
          background: 'none', border: 'none', color: 'var(--primary-dark)', 
          fontWeight: 700, marginBottom: '24px', cursor: 'pointer', padding: 0
        }}
      >
        <ChevronLeft size={20} /> Voltar
      </button>

      <h1 className="page-title" style={{ fontSize: '1.5rem', marginBottom: '8px' }}>{selectedPasture.name}</h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', fontSize: '0.9rem' }}>
        Retiro: {selectedRetiro.name}
      </p>

      <div style={{ background: 'var(--main-bg)', padding: '20px', borderRadius: '16px', border: '1px solid var(--glass-border)' }}>
        <h3 className="text-overline" style={{ marginBottom: '16px', color: 'var(--support-green)' }}>3. DADOS DO REPASSE</h3>

        <div style={{ marginBottom: '16px' }}>
           <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>Produto</label>
           <select 
              value={selectedSupplementId}
              onChange={(e) => setSelectedSupplementId(e.target.value)}
              className="input-field"
              style={{ width: '100%', padding: '12px' }}
           >
             <option value="">Selecione o produto...</option>
             {supplements.map(s => (
               <option key={s.id} value={s.id}>{s.name}</option>
             ))}
           </select>
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>Quantidade de Sacos</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button 
              onClick={() => setAmountBags(Math.max(0, amountBags - 1))}
              style={{ width: '48px', height: '48px', borderRadius: '24px', background: 'var(--primary-dark)', color: 'var(--primary-neon)', border: 'none', fontSize: '1.5rem', fontWeight: 'bold' }}
            >
              -
            </button>
            <input 
              type="number"
              value={amountBags}
              onChange={(e) => setAmountBags(parseInt(e.target.value) || 0)}
              className="input-field"
              style={{ flex: 1, textAlign: 'center', fontSize: '1.2rem', fontWeight: 'bold', padding: '12px' }}
            />
            <button 
              onClick={() => setAmountBags(amountBags + 1)}
              style={{ width: '48px', height: '48px', borderRadius: '24px', background: 'var(--primary-dark)', color: 'var(--primary-neon)', border: 'none', fontSize: '1.5rem', fontWeight: 'bold' }}
            >
              +
            </button>
          </div>
        </div>

        <hr style={{ margin: '24px 0', borderColor: 'var(--glass-border)' }} />

        <CameraCapture 
          label="📸 Foto do Cocho Abastecido" 
          onCapture={(base64) => setCochoPhoto(base64)} 
        />

        <CameraCapture 
          label="📸 Foto do Reservatório / Barracão" 
          onCapture={(base64) => setReservoirPhoto(base64)} 
        />

        <button 
          onClick={handleSaveFulfillment}
          disabled={isSaving || amountBags <= 0 || !selectedSupplementId}
          className="btn-primary"
          style={{ width: '100%', padding: '16px', fontSize: '1.1rem', marginTop: '24px', justifyContent: 'center' }}
        >
          {isSaving ? 'Salvando...' : 'Finalizar Entrega'}
        </button>
      </div>

    </div>
  );
};

export default FieldMode;
