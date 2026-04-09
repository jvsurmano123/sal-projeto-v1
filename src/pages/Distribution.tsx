import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Lot, Retiro, Profile, Farm, Reservoir, DistributionLog } from '../types';
import { Truck, Package, CheckCircle2, Clock, MapPin, Droplet, X, Calendar } from 'lucide-react';
import DeliverySchedule from '../components/DeliverySchedule';


interface DistributionProps {
  profile: Profile | null;
}

const Distribution: React.FC<DistributionProps> = ({ profile }) => {
  const [retiros, setRetiros] = useState<Retiro[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [pastures, setPastures] = useState<any[]>([]);
  const [farm, setFarm] = useState<Farm | null>(null);
  const [reservoirs, setReservoirs] = useState<Reservoir[]>([]);
  const [distributions, setDistributions] = useState<DistributionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRetiro, setSelectedRetiro] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'manual' | 'schedule'>('manual');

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

    const { data: pd } = await supabase.from('pastures').select('*, retiros!inner(*)').eq('retiros.farm_id', profile.farm_id);

    const { data: resData } = await supabase.from('reservoirs').select('*');
    const { data: distData } = await supabase.from('distributions').select('*').order('delivery_date', { ascending: false });

    if (fd) setFarm(fd as unknown as Farm);
    if (rd) setRetiros(rd);
    if (ld) setLots(ld);
    if (pd) setPastures(pd);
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
    <div className="reveal">
      <header className="page-header">
        <div>
          <h1 className="page-title">Logística de Distribuição</h1>
          <p className="page-subtitle">Roteiro semanal e romaneio de carga estratégica por retiro.</p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={() => setViewMode('manual')}
            className="btn-primary"
            style={{
              padding: '10px 20px',
              background: viewMode === 'manual' ? 'var(--primary-dark)' : 'transparent',
              color: viewMode === 'manual' ? 'white' : 'var(--primary-dark)',
              border: '1px solid var(--primary-dark)'
            }}
          >
            <Truck size={16} />
            Distribuição Manual
          </button>
          <button
            onClick={() => setViewMode('schedule')}
            className="btn-primary"
            style={{
              padding: '10px 20px',
              background: viewMode === 'schedule' ? 'var(--primary-dark)' : 'transparent',
              color: viewMode === 'schedule' ? 'white' : 'var(--primary-dark)',
              border: '1px solid var(--primary-dark)'
            }}
          >
            <Calendar size={16} />
            Escala de Entregas
          </button>
        </div>
      </header>

      {viewMode === 'schedule' ? (
        <DeliverySchedule
          profile={profile}
          farm={farm}
          retiros={retiros}
          lots={lots}
          pastures={pastures}
        />
      ) : (
        <>
          <div className="section-grid" style={{ gridTemplateColumns: '1fr 2fr' }}>
        <section className="card" style={{ display: 'flex', flexDirection: 'column', height: 'fit-content', padding: '0', overflow: 'hidden' }}>
          <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', gap: '12px' }}>
             <Truck size={18} color="var(--primary-dark)" />
             <h3 className="text-overline" style={{ color: 'var(--support-green-light)', margin: 0, fontSize: '0.65rem' }}>ROTAS DE ABASTECIMENTO</h3>
          </div>
          
          <div className="custom-scrollbar" style={{ flex: 1, maxHeight: 'calc(100vh - 300px)', overflowY: 'auto', padding: '16px' }}>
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
                  style={{ 
                    padding: '16px 20px', 
                    borderRadius: '16px', 
                    marginBottom: '12px',
                    cursor: 'pointer',
                    background: selectedRetiro === r.id ? 'var(--primary-dark)' : 'var(--white)',
                    color: selectedRetiro === r.id ? 'white' : 'var(--primary-dark)',
                    border: '1px solid',
                    borderColor: selectedRetiro === r.id ? 'var(--primary-dark)' : 'var(--glass-border)',
                    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
                  className={selectedRetiro === r.id ? '' : 'card-hover'}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <span style={{ fontWeight: '800', fontSize: '1rem' }}>{r.name}</span>
                    <span style={{ 
                      fontSize: '0.6rem', 
                      fontWeight: '800', 
                      padding: '4px 10px', 
                      borderRadius: '10px',
                      background: selectedRetiro === r.id ? 'rgba(255,255,255,0.1)' : 'var(--bg-beige-light)',
                      color: selectedRetiro === r.id ? 'white' : 'var(--primary-dark)',
                      textTransform: 'uppercase'
                    }}>
                      {trips} {trips === 1 ? 'Viagem' : 'Viagens'}
                    </span>
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: '0.6rem', fontWeight: '800', opacity: 0.5, textTransform: 'uppercase', marginBottom: '2px' }}>Carga Total (7d)</p>
                      <p style={{ fontSize: '1.25rem', fontWeight: '900', color: selectedRetiro === r.id ? 'var(--primary-neon)' : 'inherit' }}>
                        {total.toFixed(0)}<small style={{ fontSize: '0.75rem', fontWeight: '500', opacity: 0.6 }}> KG</small>
                      </p>
                    </div>
                    <div style={{ padding: '6px 12px', borderRadius: '10px', background: selectedRetiro === r.id ? 'rgba(255,255,255,0.05)' : 'var(--bg-beige-light-soft)' }}>
                      <p style={{ fontSize: '0.9rem', fontWeight: '900' }}>{bags} <small style={{ fontSize: '0.7rem', opacity: 0.6 }}>sacos</small></p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card" style={{ padding: '0', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {selectedRetiro ? (
            <>
              <div style={{ padding: '24px', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--white)' }}>
                <div>
                   <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--primary-dark)', marginBottom: '4px' }}>
                     Romaneio: {retiros.find(r => r.id === selectedRetiro)?.name}
                   </h3>
                   <p style={{ fontSize: '0.8rem', color: 'var(--support-green-light)', fontWeight: '500' }}>Carga estratégica por pasto e lote ativo.</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                   <p style={{ fontSize: '0.6rem', fontWeight: '800', color: 'var(--support-green-light)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>Peso Total da Rota</p>
                   <p style={{ fontSize: '1.4rem', fontWeight: '900', color: 'var(--primary-neon)' }}>{calculateRetiroTotal(selectedRetiro).toFixed(0)} <small style={{ fontSize: '0.8rem' }}>kg</small></p>
                </div>
              </div>
              
              <div style={{ overflowY: 'auto', padding: '24px', maxHeight: 'calc(100vh - 300px)' }} className="custom-scrollbar">
                {lots.filter(l => (l as any).pastures?.retiro_id === selectedRetiro).map(l => {
                  const consumption = (l as any).supplements?.consumption_g_day || 0;
                  const dailyKg = (l.animal_count * consumption) / 1000;
                  const target = dailyKg * 7;
                  const bagWeight = farm?.bag_weight_kg || 30;
                  const bagsNeeded = Math.ceil(target / bagWeight);
                  const stockInfo = getStockStatus(l.id, dailyKg);
                  
                  return (
                    <div key={l.id} style={{ 
                      padding: '20px', 
                      borderRadius: '16px', 
                      background: 'var(--white)',
                      border: '1px solid',
                      borderColor: stockInfo.urgent ? 'var(--accent-brown)' : 'var(--glass-border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '16px',
                      transition: 'all 0.2s ease'
                    }}>
                      <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                         <div style={{ width: '48px', height: '48px', background: stockInfo.urgent ? 'rgba(179, 128, 83, 0.05)' : 'var(--bg-beige-light)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Package size={20} color={stockInfo.urgent ? "var(--accent-brown)" : "var(--primary-dark)"} />
                         </div>
                         <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                              <h4 style={{ fontSize: '1rem', fontWeight: '800', color: 'var(--primary-dark)' }}>{l.name}</h4>
                              {stockInfo.urgent && (
                                <span style={{ fontSize: '0.55rem', background: 'var(--accent-brown)', color: '#fff', padding: '2px 8px', borderRadius: '4px', textTransform: 'uppercase', fontWeight: 900 }}>CRÍTICO</span>
                              )}
                            </div>
                            
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                               <span style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--support-green-light)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                 <MapPin size={10} /> {(l as any).pastures?.name}
                               </span>
                               <span style={{ width: '3px', height: '3px', borderRadius: '50%', background: '#ddd' }}></span>
                               <span style={{ fontSize: '0.75rem', color: '#888', fontWeight: '500' }}>{l.animal_count} cabeças • {(l as any).supplements?.name || 'Sem Suplemento'}</span>
                            </div>
                            
                            {dailyKg > 0 && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.7rem', color: stockInfo.urgent ? 'var(--accent-brown)' : '#999', fontWeight: '600' }}>
                                <Clock size={12} /> 
                                <span>Estimativa para <strong>{stockInfo.daysLeft} dias</strong></span>
                              </div>
                            )}
                         </div>
                      </div>
                      
                      <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: '24px' }}>
                        <div style={{ display: 'flex', gap: '16px' }}>
                           <div style={{ textAlign: 'center' }}>
                              <p className="text-overline" style={{ fontSize: '0.55rem', marginBottom: '4px' }}>COTA (KG)</p>
                              <p style={{ fontSize: '1rem', fontWeight: '800' }}>{target.toFixed(0)}</p>
                           </div>
                           <div style={{ textAlign: 'center' }}>
                              <p className="text-overline" style={{ fontSize: '0.55rem', marginBottom: '4px' }}>SACOS</p>
                              <p style={{ fontSize: '1rem', fontWeight: '800', color: 'var(--primary-neon)' }}>{bagsNeeded}</p>
                           </div>
                        </div>
                        <button 
                          className="btn-primary" 
                          style={{ padding: '0 16px', height: '44px', borderRadius: '10px', fontSize: '0.75rem' }}
                          onClick={() => openDeliveryModal(l, target)}
                        >
                          <CheckCircle2 size={16} />
                          <span>ABASTECER</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#bbb', padding: '60px 40px', background: 'white' }}>
              <div style={{ width: '80px', height: '80px', background: 'var(--bg-beige-light-soft)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
                 <Truck size={40} color="#ddd" />
              </div>
              <h3 style={{ fontSize: '1rem', color: 'var(--primary-dark)', marginBottom: '8px', fontWeight: '800' }}>Nenhuma Rota Selecionada</h3>
              <p style={{ fontSize: '0.85rem', fontWeight: '500', textAlign: 'center' }}>Selecione um retiro no menu lateral para visualizar o romaneio tático.</p>
            </div>
          )}
        </section>
      </div>

      {deliveryModalLot && (
        <div className="modal-overlay" onClick={() => setDeliveryModalLot(null)}>
          <div className="modal-box reveal" onClick={e => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '1.1rem' }}>Abastecer Lote: {deliveryModalLot.name}</h3>
              <button className="menu-toggle" onClick={() => setDeliveryModalLot(null)}><X size={20} /></button>
            </div>
            
            <div style={{ marginBottom: '18px' }}>
              <label className="text-overline" style={{ display: 'block', marginBottom: '8px' }}>
                PESO ABASTECIDO (KG)
              </label>
              <input 
                type="number" 
                className="input-field" 
                value={deliveryAmount}
                onChange={e => setDeliveryAmount(e.target.value)}
              />
              <p style={{ fontSize: '0.7rem', color: 'var(--support-green-light)', fontWeight: '600', marginTop: '6px' }}>
                Sugestão tática: {Math.ceil(Number(deliveryAmount) / (farm?.bag_weight_kg || 30))} sacos de {farm?.bag_weight_kg || 30}kg
              </p>
            </div>

            <div style={{ marginBottom: '32px' }}>
              <label className="text-overline" style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                <Droplet size={14} /> COCHO / RESERVATÓRIO
              </label>
              <select 
                className="input-field"
                value={selectedReservoirId}
                onChange={e => setSelectedReservoirId(e.target.value)}
              >
                <option value="">Geral no Pasto (Sem reserva fixa)</option>
                {reservoirs.filter(r => r.pasture_id === (deliveryModalLot as any).pastures?.id).map(r => (
                  <option key={r.id} value={r.id}>{r.name} (Cap. {r.capacity_kg} sacos)</option>
                ))}
              </select>
            </div>

            <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleConfirmDelivery} disabled={loading}>
              <CheckCircle2 size={18} />
              CONFIRMAR ENTREGA
            </button>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};

export default Distribution;
