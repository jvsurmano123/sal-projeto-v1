import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { addPendingDistribution, syncPendingData } from '../lib/offlineSync';
import CameraCapture from '../components/CameraCapture';
import { MapPin, RefreshCw, Layers, CheckCircle2, ChevronLeft, Droplet, CheckSquare, XSquare, AlertCircle } from 'lucide-react';
import type { Retiro, Pasture, Reservoir, Profile, Supplement, Lot, Farm } from '../types';

interface FieldModeProps {
  profile: Profile | null;
}

const FieldMode: React.FC<FieldModeProps> = ({ profile }) => {
  const [farm, setFarm] = useState<Farm | null>(null);
  const [retiros, setRetiros] = useState<Retiro[]>([]);
  const [pastures, setPastures] = useState<Pasture[]>([]);
  const [reservoirs, setReservoirs] = useState<Reservoir[]>([]);
  const [supplements, setSupplements] = useState<Supplement[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  
  const [selectedRetiro, setSelectedRetiro] = useState<Retiro | null>(null);
  const [selectedPasture, setSelectedPasture] = useState<Pasture | null>(null);
  
  // Fulfillment Form State
  const [amountBags, setAmountBags] = useState<number>(0);
  const [hadSalt, setHadSalt] = useState<boolean>(false);
  const [hasCocho, setHasCocho] = useState<boolean>(true);
  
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
      const { data: fd } = await supabase.from('farms').select('*').eq('id', farmId).single();
      const { data: rd } = await supabase.from('retiros').select('*').eq('farm_id', farmId).order('name');
      const { data: pd } = await supabase.from('pastures').select('*, retiros!inner(*)').eq('retiros.farm_id', farmId).order('name');
      const { data: resD } = await supabase.from('reservoirs').select('*');
      const { data: sd } = await supabase.from('supplements').select('*').eq('farm_id', farmId);
      const { data: ld } = await supabase.from('lots').select('*').eq('farm_id', farmId);

      if (fd) {
        setFarm(fd as unknown as Farm);
        localStorage.setItem('offline_farm', JSON.stringify(fd));
      }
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
      if (ld) {
        setLots(ld);
        localStorage.setItem('offline_lots', JSON.stringify(ld));
      }
    } catch (err) {
      console.log('Failed to fetch live data, loading from cache...');
    } finally {
      const cachedFarm = localStorage.getItem('offline_farm');
      const cachedRetiros = localStorage.getItem('offline_retiros');
      const cachedPastures = localStorage.getItem('offline_pastures');
      const cachedReservoirs = localStorage.getItem('offline_reservoirs');
      const cachedSupplements = localStorage.getItem('offline_supplements');
      const cachedLots = localStorage.getItem('offline_lots');

      if (cachedFarm) setFarm(JSON.parse(cachedFarm));
      if (cachedRetiros) setRetiros(JSON.stringify(cachedRetiros) === 'undefined' ? [] : JSON.parse(cachedRetiros));
      if (cachedPastures) setPastures(JSON.stringify(cachedPastures) === 'undefined' ? [] : JSON.parse(cachedPastures));
      if (cachedReservoirs) setReservoirs(JSON.stringify(cachedReservoirs) === 'undefined' ? [] : JSON.parse(cachedReservoirs));
      if (cachedSupplements) setSupplements(JSON.stringify(cachedSupplements) === 'undefined' ? [] : JSON.parse(cachedSupplements));
      if (cachedLots) setLots(JSON.stringify(cachedLots) === 'undefined' ? [] : JSON.parse(cachedLots));
    }
  };

  const getPastureTarget = (pastureId: string): { bags: number, kg: number, lotId: string | null } => {
    const pastureLots = lots.filter(l => l.pasture_id === pastureId);
    let totalTargetKg = 0;
    
    pastureLots.forEach(lot => {
      const supplement = supplements.find(s => s.id === lot.supplement_id);
      const consumption = supplement?.consumption_g_day || 0;
      const dailyKg = (lot.animal_count * consumption) / 1000;
      totalTargetKg += dailyKg * 7;
    });

    const bagWeight = farm?.bag_weight_kg || 30;
    return {
      bags: Math.ceil(totalTargetKg / bagWeight),
      kg: totalTargetKg,
      lotId: pastureLots.length > 0 ? pastureLots[0].id : null
    };
  };

  const handleSelectPasture = (pasture: Pasture) => {
    setSelectedPasture(pasture);
    const target = getPastureTarget(pasture.id);
    setAmountBags(target.bags);
    setHadSalt(false);
    setHasCocho(true);
    setReservoirPhoto(null);
    setCochoPhoto(null);
  };

  const handleSaveFulfillment = async () => {
    if (!selectedPasture) return;
    
    const target = getPastureTarget(selectedPasture.id);
    const bagWeight = farm?.bag_weight_kg || 30;

    if (!target.lotId) {
      alert('Nenhum lote ativo neste pasto. Operação não permitida.');
      return;
    }

    setIsSaving(true);
    try {
      await addPendingDistribution({
        lot_id: target.lotId,
        amount_delivered_kg: amountBags * bagWeight,
        delivery_date: new Date().toISOString(),
        had_salt: hadSalt,
        has_cocho: hasCocho,
        reservoir_photo_base64: reservoirPhoto || undefined,
        cocho_photo_base64: cochoPhoto || undefined
      });

      alert('Checklist e abatecimento salvos com sucesso!');
      
      // Reset form
      setSelectedPasture(null);
      
      // Auto-sync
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
            <p className="page-subtitle" style={{ fontSize: '0.9rem' }}>Checklist Logístico</p>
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
            const target = getPastureTarget(pasture.id);

            return (
              <button
                key={pasture.id}
                onClick={() => handleSelectPasture(pasture)}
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
                    <div style={{ fontSize: '0.75rem', color: 'var(--support-green)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                       <Droplet size={12} /> {resCount} Cochos
                    </div>
                  </div>
                </div>
                
                {target.lotId ? (
                   <div style={{ textAlign: 'center', padding: '6px 12px', background: 'var(--bg-beige-light)', borderRadius: '8px' }}>
                     <p style={{ fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--primary-dark)' }}>SUGESTÃO</p>
                     <p style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--primary-neon)' }}>{target.bags} <small style={{ fontSize: '0.6rem' }}>sacos</small></p>
                   </div>
                ) : (
                   <div style={{ textAlign: 'center', color: '#999' }}>
                     <AlertCircle size={20} />
                   </div>
                )}
              </button>
            )
          })}
        </div>
      </div>
    );
  }

  // Screen 3: Fulfillment Form (Checklist & Delivery)
  const pastureTarget = getPastureTarget(selectedPasture.id);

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

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '1.5rem', marginBottom: '4px' }}>{selectedPasture.name}</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Retiro: {selectedRetiro.name}
          </p>
        </div>
        <div style={{ textAlign: 'center', padding: '8px 16px', background: 'var(--primary-dark)', borderRadius: '12px', color: 'var(--primary-neon)' }}>
           <p style={{ fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase', opacity: 0.8 }}>META / MANEJO</p>
           <p style={{ fontSize: '1.5rem', fontWeight: 900 }}>{pastureTarget.bags} <small style={{ fontSize: '0.8rem', color: 'white', fontWeight: 600 }}>SACOS</small></p>
        </div>
      </div>

      <div style={{ background: 'var(--main-bg)', padding: '20px', borderRadius: '16px', border: '1px solid var(--glass-border)' }}>
        
        {/* CHECKLIST */}
        <h3 className="text-overline" style={{ marginBottom: '16px', color: 'var(--support-green)' }}>3. CHECKLIST DO PASTO</h3>

        <div style={{ marginBottom: '20px' }}>
           <p style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--primary-dark)', marginBottom: '10px' }}>Ainda possuía sal no cocho?</p>
           <div style={{ display: 'flex', gap: '12px' }}>
              <button 
                onClick={() => setHadSalt(true)}
                style={{ flex: 1, padding: '12px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', border: hadSalt ? '2px solid var(--support-green)' : '1px solid var(--glass-border)', background: hadSalt ? 'rgba(118,171,61,0.1)' : 'white', fontWeight: 700, color: hadSalt ? 'var(--support-green)' : '#666' }}
              >
                 <CheckSquare size={18} /> Sim
              </button>
              <button 
                onClick={() => setHadSalt(false)}
                style={{ flex: 1, padding: '12px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', border: !hadSalt ? '2px solid var(--accent-brown)' : '1px solid var(--glass-border)', background: !hadSalt ? 'rgba(179,128,83,0.1)' : 'white', fontWeight: 700, color: !hadSalt ? 'var(--accent-brown)' : '#666' }}
              >
                 <XSquare size={18} /> Não (Zerado)
              </button>
           </div>
        </div>

        <div style={{ marginBottom: '24px' }}>
           <p style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--primary-dark)', marginBottom: '10px' }}>O cocho/reservatório está estruturalmente bom?</p>
           <div style={{ display: 'flex', gap: '12px' }}>
              <button 
                onClick={() => setHasCocho(true)}
                style={{ flex: 1, padding: '12px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', border: hasCocho ? '2px solid var(--support-green)' : '1px solid var(--glass-border)', background: hasCocho ? 'rgba(118,171,61,0.1)' : 'white', fontWeight: 700, color: hasCocho ? 'var(--support-green)' : '#666' }}
              >
                 <CheckSquare size={18} /> Em Ordem
              </button>
              <button 
                onClick={() => setHasCocho(false)}
                style={{ flex: 1, padding: '12px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', border: !hasCocho ? '2px solid var(--accent-brown)' : '1px solid var(--glass-border)', background: !hasCocho ? 'rgba(179,128,83,0.1)' : 'white', fontWeight: 700, color: !hasCocho ? 'var(--accent-brown)' : '#666' }}
              >
                 <AlertCircle size={18} /> Danificado
              </button>
           </div>
        </div>

        <hr style={{ margin: '24px 0', borderColor: 'var(--glass-border)' }} />

        {/* DISTRIBUIÇÃO */}
        <h3 className="text-overline" style={{ marginBottom: '16px', color: 'var(--support-green)' }}>4. QUANTIDADE DEPOSITADA</h3>

        <div style={{ marginBottom: '16px' }}>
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
              style={{ flex: 1, textAlign: 'center', fontSize: '1.2rem', fontWeight: 'bold', padding: '12px', border: amountBags !== pastureTarget.bags ? '2px solid var(--accent-brown)' : '1px solid var(--glass-border)' }}
            />
            <button 
              onClick={() => setAmountBags(amountBags + 1)}
              style={{ width: '48px', height: '48px', borderRadius: '24px', background: 'var(--primary-dark)', color: 'var(--primary-neon)', border: 'none', fontSize: '1.5rem', fontWeight: 'bold' }}
            >
              +
            </button>
          </div>
          {amountBags !== pastureTarget.bags && (
            <p style={{ color: 'var(--accent-brown)', fontSize: '0.75rem', fontWeight: 600, marginTop: '8px', textAlign: 'center' }}>
               Aviso: Operação difere da meta ({pastureTarget.bags} sacos).
            </p>
          )}
        </div>

        <hr style={{ margin: '24px 0', borderColor: 'var(--glass-border)' }} />

        <CameraCapture 
          label="📸 Foto do Cocho Abastecido (Opcional)" 
          onCapture={(base64) => setCochoPhoto(base64)} 
        />

        <CameraCapture 
          label="📸 Foto do Reservatório / Anomalia (Opcional)" 
          onCapture={(base64) => setReservoirPhoto(base64)} 
        />

        <button 
          onClick={handleSaveFulfillment}
          disabled={isSaving || amountBags <= 0}
          className="btn-primary"
          style={{ width: '100%', padding: '16px', fontSize: '1.1rem', marginTop: '24px', justifyContent: 'center' }}
        >
          {isSaving ? 'Salvando...' : 'Concluir Expedição'}
        </button>
      </div>

    </div>
  );
};

export default FieldMode;
