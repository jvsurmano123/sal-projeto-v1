import React, { useState, useEffect } from 'react';
import { Truck, FileText, Download, MapPin, ChevronRight } from 'lucide-react';
import type { Profile, Farm, Retiro } from '../types';
import { calculateDeliveryRoutes, type DeliveryPlan, type TruckRoute } from '../utils/routeCalculator';
import { generateDeliveryPDF } from '../utils/pdfGenerator';

interface DeliveryScheduleProps {
  profile: Profile | null;
  farm: Farm | null;
  retiros: Retiro[];
  lots: any[];
  pastures: any[];
}

const DeliverySchedule: React.FC<DeliveryScheduleProps> = ({ profile, farm, retiros, lots, pastures }) => {
  const [deliveryPlans, setDeliveryPlans] = useState<DeliveryPlan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<DeliveryPlan | null>(null);
  const [scheduleDate, setScheduleDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [responsibleName, setResponsibleName] = useState<string>(profile?.full_name || '');

  useEffect(() => {
    if (farm && retiros.length > 0 && lots.length > 0) {
      const plans = calculateDeliveryRoutes(lots, retiros, pastures, farm);
      setDeliveryPlans(plans);
    }
  }, [farm, retiros, lots, pastures]);

  useEffect(() => {
    if (profile?.full_name) {
      setResponsibleName(profile.full_name);
    }
  }, [profile]);

  const handleGeneratePDF = (route: TruckRoute, retiroName: string) => {
    if (!farm) return;
    
    generateDeliveryPDF({
      farmName: farm.name || 'Fazenda',
      retiroName,
      scheduleDate: new Date(scheduleDate).toLocaleDateString('pt-BR'),
      responsibleName,
      truckCapacity: farm.vehicle_capacity_kg,
      route
    });
  };

  const handleGenerateAllPDFs = (plan: DeliveryPlan) => {
    if (!farm) return;
    
    plan.routes.forEach(route => {
      generateDeliveryPDF({
        farmName: farm.name || 'Fazenda',
        retiroName: plan.retiro_name,
        scheduleDate: new Date(scheduleDate).toLocaleDateString('pt-BR'),
        responsibleName,
        truckCapacity: farm.vehicle_capacity_kg,
        route
      });
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Configuração da Escala */}
      <section className="card">
        <div className="card-header" style={{ marginBottom: '20px' }}>
          <h3 className="text-overline" style={{ color: 'var(--signal)' }}>CONFIGURAÇÃO DA ESCALA</h3>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div>
            <label style={{ fontSize: '0.8rem', color: 'var(--primary-dark)', fontWeight: 600, marginBottom: '6px', display: 'block' }}>
              Data da Distribuição
            </label>
            <input
              type="date"
              className="input-field"
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
              style={{ fontSize: '0.95rem', padding: '12px 14px' }}
            />
          </div>
          
          <div>
            <label style={{ fontSize: '0.8rem', color: 'var(--primary-dark)', fontWeight: 600, marginBottom: '6px', display: 'block' }}>
              Responsável pela Distribuição
            </label>
            <input
              type="text"
              className="input-field"
              value={responsibleName}
              onChange={(e) => setResponsibleName(e.target.value)}
              placeholder="Nome do responsável"
              style={{ fontSize: '0.95rem', padding: '12px 14px' }}
            />
          </div>
        </div>
      </section>

      {/* Lista de Planos por Retiro */}
      <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{
          padding: '20px 28px',
          borderBottom: '1px solid var(--glass-border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--background)'
        }}>
          <div>
            <h3 className="text-overline" style={{ color: 'var(--signal)' }}>ESCALA DE DISTRIBUIÇÃO</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)', margin: 0, marginTop: '2px' }}>
              {deliveryPlans.length} retiros com distribuição programada
            </p>
          </div>
        </div>

        <div style={{ padding: '24px' }}>
          {deliveryPlans.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px', color: 'var(--muted-foreground)' }}>
              <Truck size={48} style={{ marginBottom: '16px', opacity: 0.3 }} />
              <p style={{ fontSize: '0.9rem' }}>Nenhum lote com suplemento configurado para distribuição.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {deliveryPlans.map(plan => (
                <div
                  key={plan.retiro_id}
                  style={{
                    border: '1px solid var(--glass-border)',
                    borderRadius: '16px',
                    overflow: 'hidden',
                    background: 'var(--background)'
                  }}
                >
                  {/* Cabeçalho do Retiro */}
                  <div
                    style={{
                      padding: '20px 24px',
                      background: selectedPlan?.retiro_id === plan.retiro_id ? 'var(--primary-dark)' : 'var(--bg-beige-light)',
                      color: selectedPlan?.retiro_id === plan.retiro_id ? 'var(--primary-foreground)' : 'var(--foreground)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      transition: 'all 0.2s ease'
                    }}
                    onClick={() => setSelectedPlan(selectedPlan?.retiro_id === plan.retiro_id ? null : plan)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <div style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '12px',
                        background: selectedPlan?.retiro_id === plan.retiro_id ? 'rgba(255,255,255,0.1)' : 'var(--background)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <MapPin size={24} color={selectedPlan?.retiro_id === plan.retiro_id ? 'var(--signal)' : 'var(--primary-dark)'} />
                      </div>
                      <div>
                        <h4 style={{ fontSize: '1.1rem', fontWeight: '800', marginBottom: '4px' }}>{plan.retiro_name}</h4>
                        <p style={{ fontSize: '0.8rem', opacity: 0.7, margin: 0 }}>
                          {plan.routes.length} {plan.routes.length === 1 ? 'viagem' : 'viagens'} • {plan.routes.reduce((sum, r) => sum + r.stops.length, 0)} paradas
                        </p>
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                      <div style={{ textAlign: 'right' }}>
                        <p style={{ fontSize: '0.7rem', fontWeight: '800', opacity: 0.6, textTransform: 'uppercase', marginBottom: '2px' }}>Carga Total</p>
                        <p style={{ fontSize: '1.3rem', fontWeight: '900' }}>
                          {plan.total_weight_kg.toFixed(0)} <small style={{ fontSize: '0.7rem', opacity: 0.7 }}>kg</small>
                        </p>
                        <p style={{ fontSize: '0.75rem', opacity: 0.7 }}>{plan.total_bags} sacos</p>
                      </div>
                      
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleGenerateAllPDFs(plan);
                        }}
                        className="btn-primary"
                        style={{ padding: '10px 16px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Download size={16} />
                        Gerar PDFs
                      </button>
                      
                      <ChevronRight
                        size={24}
                        style={{
                          transform: selectedPlan?.retiro_id === plan.retiro_id ? 'rotate(90deg)' : 'rotate(0deg)',
                          transition: 'transform 0.2s ease'
                        }}
                      />
                    </div>
                  </div>

                  {/* Detalhes das Viagens */}
                  {selectedPlan?.retiro_id === plan.retiro_id && (
                    <div style={{ padding: '24px', background: 'var(--background)' }}>
                      {plan.routes.map((route, routeIndex) => (
                        <div
                          key={routeIndex}
                          style={{
                            marginBottom: routeIndex < plan.routes.length - 1 ? '24px' : 0,
                            padding: '20px',
                            background: 'var(--bg-beige-light-soft)',
                            borderRadius: '12px',
                            border: '1px solid var(--glass-border)'
                          }}
                        >
                          {/* Cabeçalho da Viagem */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <div style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '10px',
                                background: 'var(--primary-dark)',
                                color: 'var(--primary-foreground)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: '900',
                                fontSize: '1.1rem'
                              }}>
                                {route.trip_number}
                              </div>
                              <div>
                                <h5 style={{ fontSize: '0.95rem', fontWeight: '800', color: 'var(--primary-dark)', marginBottom: '2px' }}>
                                  Viagem {route.trip_number}
                                </h5>
                                <p style={{ fontSize: '0.75rem', color: 'var(--signal)', margin: 0 }}>
                                  {route.total_weight_kg.toFixed(0)} kg • {route.total_bags} sacos • {route.stops.length} paradas
                                </p>
                              </div>
                            </div>
                            
                            <button
                              onClick={() => handleGeneratePDF(route, plan.retiro_name)}
                              className="btn-primary"
                              style={{ padding: '8px 14px', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                            >
                              <FileText size={14} />
                              Gerar PDF
                            </button>
                          </div>

                          {/* Lista de Paradas */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {route.stops.map((stop, stopIndex) => (
                              <div
                                key={stopIndex}
                                style={{
                                  padding: '14px 16px',
                                  background: 'var(--background)',
                                  borderRadius: '10px',
                                  border: '1px solid var(--glass-border)',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                  <div style={{
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '8px',
                                    background: 'var(--bg-beige-light)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontWeight: '800',
                                    fontSize: '0.85rem',
                                    color: 'var(--primary-dark)'
                                  }}>
                                    {stop.order_sequence}
                                  </div>
                                  <div>
                                    <p style={{ fontSize: '0.9rem', fontWeight: '700', color: 'var(--primary-dark)', marginBottom: '2px' }}>
                                      {stop.pasture_name}
                                    </p>
                                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0 }}>
                                      Lote: {stop.lot_name} • {stop.animal_count} cabeças
                                    </p>
                                  </div>
                                </div>
                                
                                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                  <div style={{ textAlign: 'right' }}>
                                    <p style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)', marginBottom: '2px' }}>Quantidade</p>
                                    <p style={{ fontSize: '0.9rem', fontWeight: '800', color: 'var(--primary-dark)' }}>
                                      {stop.planned_amount_kg.toFixed(0)} kg
                                    </p>
                                  </div>
                                  <div style={{
                                    padding: '6px 12px',
                                    background: 'var(--bg-beige-light)',
                                    borderRadius: '8px'
                                  }}>
                                    <p style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--primary-dark)' }}>
                                      {stop.bags_needed} <small style={{ fontSize: '0.7rem', opacity: 0.6 }}>sacos</small>
                                    </p>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default DeliverySchedule;
