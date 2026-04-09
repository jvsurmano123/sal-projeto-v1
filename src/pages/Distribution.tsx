import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Lot, Retiro, Profile, Farm, Reservoir, DistributionLog } from '../types';
import { Truck, Package, CheckCircle2, Clock, MapPin, Droplet } from 'lucide-react';

interface DistributionProps {
  profile: Profile | null;
}

const Distribution: React.FC<DistributionProps> = ({ profile }) => {
  const [retiros, setRetiros] = useState<Retiro[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [farm, setFarm] = useState<Farm | null>(null);
  const [reservoirs, setReservoirs] = useState<Reservoir[]>([]);
  const [distributions, setDistributions] = useState<DistributionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRetiro, setSelectedRetiro] = useState<string | null>(null);

  // Delivery Modal State
  const [deliveryModalLot, setDeliveryModalLot] = useState<Lot | null>(null);
  const [deliveryAmount, setDeliveryAmount] = useState<string>('');
  const [selectedReservoirId, setSelectedReservoirId] = useState<string>('');

  useEffect(() => {
    if (profile?.farm_id) {
      fetchData();
    }
  }, [profile]);

  const fetchData = async () => {
    if (!profile?.farm_id) return;
    setLoading(true);
    
    const { data: fd } = await supabase.from('farms').select('*').eq('id', profile.farm_id).single();
    
    const { data: rd } = await supabase
      .from('retiros')
      .select('*')
      .eq('farm_id', profile.farm_id);
      
    const { data: ld } = await supabase.from('lots').select(`
      *,
      pastures(id, name, retiro_id),
      supplements(id, name, consumption_g_day)
    `).eq('farm_id', profile.farm_id);

    const { data: resData } = await supabase.from('reservoirs').select('*');
    const { data: distData } = await supabase.from('distributions').select('*').order('delivery_date', { ascending: false });

    if (fd) setFarm(fd as unknown as Farm);
    if (rd) setRetiros(rd);
    if (ld) setLots(ld);
    if (resData) setReservoirs(resData);
    if (distData) setDistributions(distData);
    setLoading(false);
  };

  const openDeliveryModal = (lot: Lot, targetKg: number) => {
    setDeliveryModalLot(lot);
    setDeliveryAmount(targetKg.toFixed(0));
    const lotRes = reservoirs.filter(r => r.pasture_id === (lot as any).pastures?.id);
    if (lotRes.length > 0) setSelectedReservoirId(lotRes[0].id);
    else setSelectedReservoirId('');
  };

  const handleConfirmDelivery = async () => {
    if (!profile?.id || !deliveryModalLot) return;
    setLoading(true);
    
    // Convert to ISO Date matching Postgres timestamp
    const now = new Date();
    
    const { error } = await supabase.from('distributions').insert({
      lot_id: deliveryModalLot.id,
      reservoir_id: selectedReservoirId || null,
      amount_delivered_kg: Number(deliveryAmount) || 0,
      delivery_date: now.toISOString(),
      delivered_by: profile.id
    });

    if (error) alert(error.message);
    else {
      setDeliveryModalLot(null);
      await fetchData();
    }
    setLoading(false);
  };

  const calculateRetiroTotal = (retiroId: string) => {
    const retiroLots = lots.filter(l => (l as any).pastures?.retiro_id === retiroId);
    let totalKg = 0;
    retiroLots.forEach(l => {
      const consumption = (l as any).supplements?.consumption_g_day || 0;
      totalKg += (l.animal_count * consumption * 7) / 1000;
    });
    return totalKg;
  };

  const getStockStatus = (lotId: string, dailyConsumptionKg: number) => {
    const lotDist = distributions.filter(d => d.lot_id === lotId);
    if (lotDist.length === 0 || dailyConsumptionKg <= 0) return { daysLeft: 0, status: 'Sem Histórico', urgent: true };
    
    const lastDelivery = lotDist[0];
    const deliveryDate = new Date(lastDelivery.delivery_date);
    const today = new Date();
    
    const diffTime = Math.abs(today.getTime() - deliveryDate.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    const totalDaysStock = lastDelivery.amount_delivered_kg / dailyConsumptionKg;
    const daysLeft = Math.floor(totalDaysStock - diffDays);
    
    if (daysLeft < 0) return { daysLeft: 0, status: 'Esgotado', urgent: true, lastDose: lastDelivery.amount_delivered_kg };
    if (daysLeft <= 2) return { daysLeft, status: 'Crítico', urgent: true, lastDose: lastDelivery.amount_delivered_kg };
    return { daysLeft, status: 'Normal', urgent: false, lastDose: lastDelivery.amount_delivered_kg };
  };

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)' }}>Otimizando rotas de logística...</div>;

  return (
    <div className="reveal page-container">
      <header className="page-header">
        <h1 className="page-title">Logística de Distribuição</h1>
        <p className="page-subtitle">Roteiro semanal e romaneio de carga por retiro</p>
      </header>

      <div className="grid-container" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))' }}>
        <section className="card card-hover" style={{ display: 'flex', flexDirection: 'column', height: 'fit-content' }}>
          <div className="card-header" style={{ marginBottom: '24px' }}>
            <h3 className="text-overline" style={{ color: 'var(--support-green)', display: 'flex', alignItems: 'center', gap: '12px' }}>
               <Truck size={20} className="text-primary-neon" /> ROTAS DE ABASTECIMENTO
            </h3>
          </div>
          
          <div className="custom-scrollbar" style={{ flex: 1, maxHeight: '600px', overflowY: 'auto', paddingRight: '4px' }}>
            {retiros.map(r => {
              const total = calculateRetiroTotal(r.id);
              const bagWeight = farm?.bag_weight_kg || 30;
              const vehCapacity = farm?.vehicle_capacity_kg || 1000;
              const bags = Math.ceil(total / bagWeight);
              const trips = Math.ceil(total / vehCapacity);

              return (
                <div 
                  key={r.id} 
                  onClick={() => setSelectedRetiro(r.id)}
                  className={selectedRetiro === r.id ? '' : 'hover-glow'}
                  style={{ 
                    padding: '24px', 
                    borderRadius: '20px', 
                    marginBottom: '16px',
                    cursor: 'pointer',
                    background: selectedRetiro === r.id ? 'var(--primary-dark)' : 'white',
                    color: selectedRetiro === r.id ? 'var(--white)' : 'var(--primary-dark)',
                    border: '1px solid',
                    borderColor: selectedRetiro === r.id ? 'var(--primary-dark)' : 'var(--glass-border)',
                    transition: 'all 0.3s ease',
                    boxShadow: selectedRetiro === r.id ? 'var(--shadow-premium)' : 'var(--shadow-sm)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <span style={{ fontWeight: '800', fontSize: '1.1rem' }}>{r.name}</span>
                    <div style={{ background: selectedRetiro === r.id ? 'rgba(255,255,255,0.1)' : 'var(--bg-beige-light)', padding: '4px 10px', borderRadius: '20px' }}>
                       <span style={{ fontSize: '0.65rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{trips} Viagens Previstas</span>
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: '16px' }}>
                    <div>
                      <p style={{ fontSize: '0.7rem', fontWeight: '800', opacity: 0.6, textTransform: 'uppercase', marginBottom: '4px' }}>Peso Total (Semanal)</p>
                      <p style={{ fontSize: '1.8rem', fontWeight: '900', color: selectedRetiro === r.id ? 'var(--primary-neon)' : 'inherit' }}>{total.toFixed(0)} <small style={{ fontSize: '0.9rem', fontWeight: '500', opacity: 0.6 }}>kg</small></p>
                    </div>
                    <div style={{ padding: '8px 16px', background: selectedRetiro === r.id ? 'rgba(255,255,255,0.1)' : 'rgba(118, 171, 61, 0.05)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
                      <p style={{ fontSize: '0.65rem', fontWeight: '800', textTransform: 'uppercase', opacity: 0.7, marginBottom: '2px' }}>Volume</p>
                      <p style={{ fontSize: '1rem', fontWeight: '900' }}>~ {bags} <small style={{ fontWeight: '500' }}>Sacos</small></p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card" style={{ background: 'var(--main-bg)', display: 'flex', flexDirection: 'column' }}>
          {selectedRetiro ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px', borderBottom: '1px solid var(--glass-border)', paddingBottom: '24px' }}>
                <div>
                  <h3 style={{ fontSize: '1.4rem', color: 'var(--primary-dark)' }}>
                    Romaneio: {retiros.find(r => r.id === selectedRetiro)?.name}
                  </h3>
                  <p style={{ color: 'var(--support-green)', fontWeight: '500' }}>Detalhamento por pasto e lote</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                   <p style={{ fontSize: '0.7rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', letterSpacing: '1px' }}>PESO TOTAL DA CARGA</p>
                   <p style={{ fontSize: '1.8rem', fontWeight: '900', color: 'var(--primary-neon)' }}>{calculateRetiroTotal(selectedRetiro).toFixed(0)} kg</p>
                </div>
              </div>
              
              <div style={{ display: 'grid', gap: '20px' }}>
                {lots.filter(l => (l as any).pastures?.retiro_id === selectedRetiro).map(l => {
                  const consumption = (l as any).supplements?.consumption_g_day || 0;
                  const dailyKg = (l.animal_count * consumption) / 1000;
                  const target = dailyKg * 7;
                  const bagWeight = farm?.bag_weight_kg || 30;
                  const bagsNeeded = Math.ceil(target / bagWeight);
                  const stockInfo = getStockStatus(l.id, dailyKg);
                  
                  return (
                    <div key={l.id} style={{ 
                      padding: '24px', 
                      borderRadius: '20px', 
                      background: 'white',
                      border: '1px solid',
                      borderColor: stockInfo.urgent ? 'var(--accent-brown)' : 'var(--glass-border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      boxShadow: stockInfo.urgent ? '0 4px 12px rgba(179, 128, 83, 0.15)' : '0 4px 12px rgba(0,0,0,0.02)'
                    }}>
                      <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                         <div style={{ width: '56px', height: '56px', background: stockInfo.urgent ? 'rgba(179, 128, 83, 0.1)' : 'var(--bg-beige-light)', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Package size={24} color={stockInfo.urgent ? "var(--accent-brown)" : "var(--primary-dark)"} />
                         </div>
                         <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                              <h4 style={{ fontSize: '1.2rem', fontWeight: '800', color: 'var(--primary-dark)' }}>{l.name}</h4>
                              {stockInfo.urgent && (
                                <span style={{ fontSize: '0.65rem', background: 'var(--accent-brown)', color: '#fff', padding: '2px 8px', borderRadius: '10px', textTransform: 'uppercase', fontWeight: 800 }}>Urgente</span>
                              )}
                            </div>
                            
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                               <span style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--support-green)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                 <MapPin size={12} /> {(l as any).pastures?.name}
                               </span>
                               <span style={{ width: '4px', height: '4px', borderRadius: '50%', background: '#ccc' }}></span>
                               <span style={{ fontSize: '0.85rem', color: '#888' }}>{l.animal_count} cabeças • {(l as any).supplements?.name || 'Sem Suplemento'}</span>
                            </div>
                            
                            {dailyKg > 0 && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: stockInfo.urgent ? 'var(--accent-brown)' : '#666' }}>
                                <Clock size={14} /> 
                                <span>Estoque para <strong>{stockInfo.daysLeft} dias</strong> (Consumo: {dailyKg.toFixed(1)} kg/dia)</span>
                              </div>
                            )}
                         </div>
                      </div>
                      
                      <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: '32px' }}>
                        <div style={{ display: 'flex', gap: '24px' }}>
                           <div style={{ textAlign: 'center' }}>
                              <p style={{ fontSize: '0.65rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', marginBottom: '4px' }}>COTA (KG)</p>
                              <p style={{ fontSize: '1.2rem', fontWeight: '800' }}>{target.toFixed(1)}</p>
                           </div>
                           <div style={{ textAlign: 'center' }}>
                              <p style={{ fontSize: '0.65rem', fontWeight: '800', color: 'var(--support-green)', textTransform: 'uppercase', marginBottom: '4px' }}>SACOS</p>
                              <p style={{ fontSize: '1.2rem', fontWeight: '800', color: 'var(--primary-neon)' }}>{bagsNeeded}</p>
                           </div>
                        </div>
                        <button 
                          className="btn-primary" 
                          style={{ padding: '0 24px', height: '54px', borderRadius: '16px' }}
                          onClick={() => openDeliveryModal(l, target)}
                        >
                          <CheckCircle2 size={18} />
                          <span>NOVO SUPRIMENTO</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#999', padding: '100px 0' }}>
              <div style={{ width: '100px', height: '100px', background: '#f5f4f0', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px' }}>
                 <Truck size={48} color="#ccc" />
              </div>
              <h3 style={{ fontSize: '1.2rem', color: 'var(--primary-dark)', marginBottom: '8px' }}>Nenhuma Rota Selecionada</h3>
              <p style={{ fontWeight: '500' }}>Selecione um retiro à esquerda para visualizar a carga estratégica.</p>
            </div>
          )}
        </section>
      </div>

      {deliveryModalLot && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(255, 255, 255, 0.7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          backdropFilter: 'blur(10px)'
        }}>
          <div className="card reveal" style={{ width: '400px', border: '1px solid var(--glass-border)', boxShadow: '0 20px 40px rgba(0,0,0,0.1)' }}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '24px', color: 'var(--primary-dark)', fontWeight: 800 }}>Confirmar Entrega: {deliveryModalLot.name}</h3>
            
            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--support-green)', display: 'block', marginBottom: '8px', textTransform: 'uppercase' }}>
                Peso Abastecido (kg)
              </label>
              <input 
                type="number" 
                className="input-field" 
                value={deliveryAmount}
                onChange={e => setDeliveryAmount(e.target.value)}
                style={{ fontSize: '1.2rem', padding: '12px' }}
              />
              <p style={{ fontSize: '0.75rem', color: '#666', marginTop: '6px' }}>
                Convertido em sacos: {Math.ceil(Number(deliveryAmount) / (farm?.bag_weight_kg || 30))} sacos (Tamanho: {farm?.bag_weight_kg || 30}kg)
              </p>
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--support-green)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', textTransform: 'uppercase' }}>
                <Droplet size={14} /> Selecionar Cocho / Reservatório
              </label>
              <select 
                className="input-field"
                value={selectedReservoirId}
                onChange={e => setSelectedReservoirId(e.target.value)}
                style={{ padding: '12px', fontSize: '1rem' }}
              >
                <option value="">Não Especificado (Geral no Pasto)</option>
                {reservoirs.filter(r => r.pasture_id === (deliveryModalLot as any).pastures?.id).map(r => (
                  <option key={r.id} value={r.id}>{r.name} (Cap. {r.capacity_kg} sacos)</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button className="btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleConfirmDelivery} disabled={loading}>Confirmar</button>
              <button className="btn-primary" style={{ flex: 1, justifyContent: 'center', background: 'transparent', color: 'var(--primary-dark)', border: '1px solid var(--glass-border)' }} onClick={() => setDeliveryModalLot(null)} disabled={loading}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Distribution;
