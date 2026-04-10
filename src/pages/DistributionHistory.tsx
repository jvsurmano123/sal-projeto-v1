import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { DistributionLog, Profile, Lot, Pasture, Retiro } from '../types';
import { MapPin, Package, CheckSquare, XSquare, AlertCircle, Camera, CheckCircle2, X } from 'lucide-react';

interface HistoryProps {
  profile: Profile | null;
}

// Extends DistributionLog payload with the foreign data we will stitch
interface ExtendedRecord extends DistributionLog {
  lotInfo?: Lot;
  pastureInfo?: Pasture;
  retiroInfo?: Retiro;
}

const DistributionHistory: React.FC<HistoryProps> = ({ profile }) => {
  const [records, setRecords] = useState<ExtendedRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [photoModal, setPhotoModal] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    if (profile?.farm_id) {
      loadHistory();
    }
  }, [profile]);

  const loadHistory = async () => {
    setLoading(true);
    // 1. Fetch relations belonging to this farm to map manually, since REST nested filters can be verbose
    const { data: lots } = await supabase.from('lots').select('*').eq('farm_id', profile?.farm_id);
    const { data: pastures } = await supabase.from('pastures').select('*, retiros!inner(*)').eq('retiros.farm_id', profile?.farm_id);
    const { data: retiros } = await supabase.from('retiros').select('*').eq('farm_id', profile?.farm_id);
    
    // 2. Fetch distributions and order by newest first
    const { data: dists } = await supabase.from('distributions')
      .select('*')
      .order('delivery_date', { ascending: false });

    if (lots && pastures && retiros && dists) {
      // Map the relational data to each record
      const extended: ExtendedRecord[] = dists.map(dist => {
        const lot = lots.find(l => l.id === dist.lot_id);
        const pasture = pastures.find(p => p.id === lot?.pasture_id);
        const retiro = retiros.find(r => r.id === pasture?.retiro_id);
        
        return {
          ...dist,
          lotInfo: lot,
          pastureInfo: pasture as Pasture | undefined,
          retiroInfo: retiro
        };
      }).filter(d => d.retiroInfo !== undefined); // Only show logs belonging to THIS farm

      setRecords(extended);
    }
    setLoading(false);
  };

  if (loading) {
     return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)', fontFamily: 'var(--font-display)', color: 'var(--primary-dark)', fontWeight: 800 }}>Carregando histórico...</div>;
  }

  return (
    <div className="reveal">
      <header className="page-header">
        <div>
          <h1 className="page-title" style={{ letterSpacing: '0.15em' }}>Histórico de Abastecimentos</h1>
          <p className="page-subtitle">Acompanhe todos os repasses e auditorias em campo.</p>
        </div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '20px' }}>
        {records.length === 0 ? (
           <div style={{ padding: '40px', textAlign: 'center', gridColumn: '1 / -1', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>Nenhum histórico encontrado.</div>
        ) : (
           records.map(record => {
             const deliveryDate = new Date(record.delivery_date);
             const farmBagWeight = 30; // Assuming 30kg, could be read from farm config
             const bags = Math.ceil(record.amount_delivered_kg / farmBagWeight);

             return (
               <div key={record.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: '16px', border: '1px solid var(--glass-border)', background: 'var(--white)' }}>
                 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                   <div>
                     <h3 style={{ fontSize: '1.2rem', color: 'var(--primary-dark)', fontFamily: 'var(--font-display)', fontWeight: 800, marginBottom: '4px', letterSpacing: '0.05em' }}>
                       {record.pastureInfo?.name || 'Pasto Desconhecido'}
                     </h3>
                     <p style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', color: 'var(--support-green-light)', fontWeight: 700 }}>
                       <MapPin size={12} /> {record.retiroInfo?.name || 'Rota'}
                     </p>
                   </div>
                   <div style={{ textAlign: 'right' }}>
                     <p style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--primary-dark)', opacity: 0.6, letterSpacing: '0.1em' }}>Data</p>
                     <p style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--primary-dark)' }}>{deliveryDate.toLocaleDateString()}</p>
                     <p style={{ fontSize: '0.7rem', color: 'var(--support-green-light)', fontWeight: 600 }}>{deliveryDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 } as any)}</p>
                   </div>
                 </div>

                 <div style={{ display: 'flex', gap: '12px' }}>
                   <div style={{ flex: 1, background: 'var(--main-bg)', padding: '12px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '12px', border: '1px solid var(--glass-border)' }}>
                     <div style={{ width: '32px', height: '32px', background: 'var(--brand-gradient)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Package size={16} color="#fff" />
                     </div>
                     <div>
                       <p style={{ fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--primary-dark)', letterSpacing: '0.05em' }}>Abastecido</p>
                       <p style={{ fontSize: '1.1rem', fontWeight: 900, color: 'var(--primary-dark)' }}>{bags} <small style={{ fontSize: '0.7rem', fontWeight: 700 }}>sacos</small></p>
                     </div>
                   </div>
                 </div>

                 {/* Checklist Status */}
                 <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--glass-border)', borderBottom: '1px solid var(--glass-border)', padding: '12px 0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary-dark)' }}>Condição do Cocho</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 800, color: record.has_cocho ? 'var(--primary-neon)' : 'var(--accent-brown)' }}>
                        {record.has_cocho ? <><CheckCircle2 size={14} /> Preservado</> : <><AlertCircle size={14} /> Danificado</>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary-dark)' }}>Sobrou sal anterior?</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 800, color: record.had_salt ? 'var(--primary-neon)' : 'var(--support-green-light)' }}>
                        {record.had_salt ? <><CheckSquare size={14} /> Tinha Resto</> : <><XSquare size={14} /> Zerado</>}
                      </div>
                    </div>
                 </div>

                  {/* Photos Grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                    {[
                      { url: record.cocho_before_photo_url, label: 'Cocho (Antes)' },
                      { url: record.cocho_after_photo_url, label: 'Cocho (Depois)' },
                      { url: record.reservoir_before_photo_url, label: 'Res (Antes)' },
                      { url: record.reservoir_after_photo_url, label: 'Res (Depois)' },
                      // Fallbacks for legacy records
                      { url: record.cocho_photo_url, label: 'Cocho (Foto)' },
                      { url: record.reservoir_photo_url, label: 'Res (Foto)' }
                    ].filter(p => p.url).map((photo, idx) => (
                      <button 
                        key={idx}
                        onClick={() => setPhotoModal({ url: photo.url!, title: `${photo.label} - ${record.pastureInfo?.name}` })}
                        style={{ padding: '8px', border: '1px solid var(--glass-border)', background: 'var(--main-bg)', borderRadius: '8px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px', fontSize: '0.7rem', fontWeight: 800, color: 'var(--primary-dark)', cursor: 'pointer', transition: 'all 0.2s', fontFamily: 'var(--font-body)' }}
                      >
                         <Camera size={12} color="var(--primary-neon)" /> {photo.label}
                      </button>
                    ))}
                  </div>

                  {record.latitude && record.longitude && (
                    <a 
                      href={`https://www.google.com/maps/search/?api=1&query=${record.latitude},${record.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary"
                      style={{ 
                        textDecoration: 'none', justifyContent: 'center', padding: '12px', 
                        fontSize: '0.85rem', gap: '8px', background: 'var(--brand-gradient)', 
                        color: '#ffffff', border: 'none', fontWeight: 900, letterSpacing: '0.1em',
                        fontFamily: 'var(--font-display)' 
                      }}
                    >
                      <MapPin size={16} /> Ver no Mapa GPS
                    </a>
                  )}
                </div>
             )
           })
        )}
      </div>

      {photoModal && (
        <div className="modal-overlay" onClick={() => setPhotoModal(null)}>
          <div className="modal-box reveal" onClick={e => e.stopPropagation()} style={{ padding: 0, maxWidth: '500px', overflow: 'hidden', border: '1px solid var(--primary-neon)' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--primary-dark)' }}>
               <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--white)', fontWeight: 800, fontFamily: 'var(--font-display)', letterSpacing: '0.1em' }}>{photoModal.title}</h3>
               <button className="menu-toggle" onClick={() => setPhotoModal(null)} style={{ color: '#fff' }}><X size={20} /></button>
            </div>
            <div style={{ background: '#000', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}>
               {/* eslint-disable-next-line @next/next/no-img-element */}
               <img src={photoModal.url} alt="Evidência" style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain' }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DistributionHistory;
