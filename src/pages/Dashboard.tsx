import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Lot, Profile, Farm } from '../types';
import { 
  Users, 
  Truck, 
  Map as MapIcon, 
  TrendingUp,
  CheckCircle,
  ArrowRight,
  Settings,
  Activity,
  X,
  Package,
  Zap
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface DashboardProps {
  profile: Profile | null;
}

const Dashboard: React.FC<DashboardProps> = ({ profile }) => {
  const [lots, setLots] = useState<Lot[]>([]);
  const [farm, setFarm] = useState<Farm | null>(null);
  const [loading, setLoading] = useState(true);
  const [newFarmName, setNewFarmName] = useState('');
  
  // Settings Mode
  const [showSettings, setShowSettings] = useState(false);
  const [editBagWeight, setEditBagWeight] = useState(30);
  const [editVehicleCapacity, setEditVehicleCapacity] = useState(1000);

  useEffect(() => {
    if (profile?.farm_id) {
      fetchData();
    } else {
      setLoading(false);
    }
  }, [profile]);

  const fetchData = async () => {
    if (!profile?.farm_id) return;
    setLoading(true);

    const { data: fData } = await supabase.from('farms').select('*').eq('id', profile.farm_id).single();
    const { data: lData } = await supabase.from('lots').select(`
      *,
      supplements(consumption_g_day)
    `).eq('farm_id', profile.farm_id);
    
    if (fData) {
      setFarm(fData);
      setEditBagWeight(fData.bag_weight_kg || 30);
      setEditVehicleCapacity(fData.vehicle_capacity_kg || 1000);
    }
    if (lData) setLots(lData);
    
    setLoading(false);
  };

  const handleUpdateSettings = async () => {
    if (!farm) return;
    setLoading(true);
    const { error } = await supabase.from('farms').update({
      bag_weight_kg: editBagWeight,
      vehicle_capacity_kg: editVehicleCapacity
    }).eq('id', farm.id);
    
    if (error) {
      alert('Erro ao atualizar configurações: ' + error.message);
    } else {
      setFarm({ ...farm, bag_weight_kg: editBagWeight, vehicle_capacity_kg: editVehicleCapacity });
      setShowSettings(false);
    }
    setLoading(false);
  };

  const handleCreateFarm = async () => {
    if (!newFarmName || !profile) {
      alert('Por favor, insira o nome da fazenda.');
      return;
    }
    
    setLoading(true);
    const { data: farm, error: farmError } = await supabase
      .from('farms')
      .insert({ name: newFarmName, owner_id: profile.id })
      .select()
      .single();
    
    if (farmError) {
      alert('Erro ao criar fazenda: ' + farmError.message);
      setLoading(false);
      return;
    }
    
    if (farm) {
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ farm_id: farm.id, role: 'admin' })
        .eq('id', profile.id);
        
      if (profileError) {
        alert('Erro ao vincular fazenda ao perfil: ' + profileError.message);
        setLoading(false);
        return;
      }
      
      window.location.reload();
    }
    setLoading(false);
  };

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '80vh' }}>
      <div className="reveal" style={{ textAlign: 'center' }}>
        <Activity className="animate-pulse" size={48} color="var(--primary-neon)" />
        <p style={{ marginTop: '16px', fontWeight: '700', color: 'var(--support-green-light)' }}>Sincronizando inteligência...</p>
      </div>
    </div>
  );

  if (!profile?.farm_id) {
    return (
      <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
        <div className="card reveal" style={{ maxWidth: '520px', textAlign: 'center', width: '100%', padding: '48px 40px' }}>
          <div style={{ 
            width: '96px', 
            height: '96px', 
            margin: '0 auto 32px', 
            borderRadius: '24px',
            background: 'linear-gradient(135deg, var(--primary-dark) 0%, #1f2d24 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 24px rgba(40, 59, 47, 0.2)'
          }}>
            <MapIcon size={48} color="var(--primary-neon)" />
          </div>
          <h2 style={{ fontSize: '2.2rem', marginBottom: '12px', fontWeight: '900' }}>Bem-vindo à Máxima</h2>
          <p style={{ color: 'var(--support-green-light)', marginBottom: '40px', fontSize: '1.05rem', lineHeight: '1.6' }}>
            Configure sua primeira unidade de produção e comece a gerenciar sua operação com inteligência.
          </p>
          <div style={{ marginBottom: '32px', textAlign: 'left' }}>
            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '10px', color: 'var(--support-green-light)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>NOME DA PROPRIEDADE</label>
            <input 
              type="text" 
              placeholder="Ex: Fazenda Horizonte Verde"
              value={newFarmName}
              onChange={(e) => setNewFarmName(e.target.value)}
              className="input-field"
              style={{ fontSize: '1rem', padding: '18px 20px' }}
            />
          </div>
          <button onClick={handleCreateFarm} className="btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '18px', fontSize: '0.95rem' }}>
            <Zap size={20} />
            INICIAR GESTÃO ESTRATÉGICA
          </button>
        </div>
      </div>
    );
  }

  const totalAnimals = lots.reduce((acc, l) => acc + (l.animal_count || 0), 0);
  const totalWeeklyKg = lots.reduce((acc, l) => {
    const consumption = (l as any).supplements?.consumption_g_day || 0;
    return acc + (l.animal_count * consumption * 7) / 1000;
  }, 0);
  const totalBags = Math.ceil(totalWeeklyKg / (farm?.bag_weight_kg || 30));

  return (
    <div className="reveal page-container">
      {/* Header */}
      <header style={{ marginBottom: '48px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
          <div style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: 'var(--primary-neon)',
            boxShadow: '0 0 12px var(--primary-neon)',
            animation: 'pulse 2s ease-in-out infinite'
          }} />
          <span style={{ 
            fontSize: '0.7rem', 
            fontWeight: '800', 
            letterSpacing: '0.15em', 
            color: 'var(--support-green-light)',
            textTransform: 'uppercase'
          }}>
            OPERAÇÃO ATIVA
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '24px', flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ fontSize: '2.8rem', marginBottom: '8px', fontWeight: '900', letterSpacing: '-0.03em' }}>
              {farm?.name}
            </h1>
            <p style={{ fontSize: '1.05rem', color: 'var(--support-green-light)', fontWeight: '500', maxWidth: '600px', lineHeight: '1.5' }}>
              Ecossistema digital de inteligência pecuária e gestão de alta precisão.
            </p>
          </div>
          <button 
            onClick={() => setShowSettings(true)} 
            className="btn-secondary" 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '10px',
              padding: '14px 24px'
            }}
          >
            <Settings size={18} />
            <span>Configurações</span>
          </button>
        </div>
      </header>

      {/* Stats Cards */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', 
        gap: '24px',
        marginBottom: '48px'
      }}>
        {/* Card 1: Rebanho */}
        <div className="card" style={{ 
          background: 'linear-gradient(135deg, var(--primary-dark) 0%, #1f2d24 100%)', 
          color: 'white',
          padding: '32px',
          position: 'relative',
          overflow: 'hidden'
        }}>
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '16px',
                background: 'rgba(118, 171, 61, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid rgba(118, 171, 61, 0.2)'
              }}>
                <Users size={28} color="var(--primary-neon)" strokeWidth={2.5} />
              </div>
              <span style={{ 
                fontSize: '0.65rem', 
                fontWeight: '800', 
                textTransform: 'uppercase', 
                letterSpacing: '0.1em',
                color: 'rgba(255,255,255,0.5)'
              }}>
                REBANHO TOTAL
              </span>
            </div>
            <div>
              <div style={{ 
                fontSize: '3.5rem', 
                fontWeight: '900', 
                letterSpacing: '-0.03em',
                marginBottom: '8px',
                display: 'flex',
                alignItems: 'baseline',
                gap: '12px'
              }}>
                {totalAnimals}
                <span style={{ fontSize: '1.1rem', fontWeight: '600', color: 'rgba(255,255,255,0.6)' }}>CAB</span>
              </div>
              <p style={{ fontSize: '0.9rem', opacity: 0.7, fontWeight: '500' }}>
                Unidades sob gestão direta
              </p>
            </div>
          </div>
          <div style={{
            position: 'absolute',
            bottom: '-20px',
            right: '-20px',
            width: '140px',
            height: '140px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(118, 171, 61, 0.1) 0%, transparent 70%)',
            pointerEvents: 'none'
          }} />
        </div>

        {/* Card 2: Demanda Semanal */}
        <div className="card" style={{ padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              background: 'rgba(118, 171, 61, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid rgba(118, 171, 61, 0.15)'
            }}>
              <Truck size={28} color="var(--primary-neon)" strokeWidth={2.5} />
            </div>
            <span style={{ 
              fontSize: '0.65rem', 
              fontWeight: '800', 
              textTransform: 'uppercase', 
              letterSpacing: '0.1em',
              color: 'var(--support-green-light)'
            }}>
              DEMANDA SEMANAL
            </span>
          </div>
          <div>
            <div style={{ 
              fontSize: '3.5rem', 
              fontWeight: '900', 
              letterSpacing: '-0.03em',
              marginBottom: '8px',
              color: 'var(--primary-dark)',
              display: 'flex',
              alignItems: 'baseline',
              gap: '12px'
            }}>
              {totalWeeklyKg.toFixed(0)}
              <span style={{ fontSize: '1.1rem', fontWeight: '600', color: 'var(--support-green-light)' }}>KG</span>
            </div>
            <p style={{ fontSize: '0.9rem', color: 'var(--support-green-light)', fontWeight: '500' }}>
              Necessidade de suplemento
            </p>
          </div>
        </div>

        {/* Card 3: Volume de Carga */}
        <div className="card" style={{ padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              background: 'rgba(179, 128, 83, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid rgba(179, 128, 83, 0.15)'
            }}>
              <Package size={28} color="var(--accent-brown)" strokeWidth={2.5} />
            </div>
            <span style={{ 
              fontSize: '0.65rem', 
              fontWeight: '800', 
              textTransform: 'uppercase', 
              letterSpacing: '0.1em',
              color: 'var(--support-green-light)'
            }}>
              VOLUME DE CARGA
            </span>
          </div>
          <div>
            <div style={{ 
              fontSize: '3.5rem', 
              fontWeight: '900', 
              letterSpacing: '-0.03em',
              marginBottom: '8px',
              color: 'var(--primary-dark)',
              display: 'flex',
              alignItems: 'baseline',
              gap: '12px'
            }}>
              {totalBags}
              <span style={{ fontSize: '1.1rem', fontWeight: '600', color: 'var(--support-green-light)' }}>SACOS</span>
            </div>
            <p style={{ fontSize: '0.9rem', color: 'var(--support-green-light)', fontWeight: '500' }}>
              Estimativa logística semanal
            </p>
          </div>
        </div>
      </div>

      {/* Action Cards & Insights */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: '1.5fr 1fr',
        gap: '32px',
        marginBottom: '48px'
      }}>
        {/* Quick Actions */}
        <section>
          <h3 style={{ 
            fontSize: '0.7rem', 
            textTransform: 'uppercase', 
            letterSpacing: '0.15em', 
            marginBottom: '20px', 
            color: 'var(--support-green-light)',
            fontWeight: '800'
          }}>
            AÇÕES ESTRATÉGICAS
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Link 
              to="/pastos" 
              className="card card-hover" 
              style={{ 
                padding: '28px', 
                display: 'flex', 
                alignItems: 'center',
                justifyContent: 'space-between',
                textDecoration: 'none',
                border: '1px solid var(--glass-border)',
                transition: 'all 0.3s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                <div style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '16px',
                  background: 'var(--primary-dark)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <MapIcon size={26} color="var(--primary-neon)" strokeWidth={2.5} />
                </div>
                <div>
                  <span style={{ 
                    fontWeight: '800', 
                    fontSize: '1.1rem', 
                    display: 'block',
                    color: 'var(--primary-dark)',
                    marginBottom: '4px'
                  }}>
                    Mapeamento de Áreas
                  </span>
                  <span style={{ 
                    fontSize: '0.85rem', 
                    color: 'var(--support-green-light)', 
                    fontWeight: '500'
                  }}>
                    Gestão de polígonos e limites via KML
                  </span>
                </div>
              </div>
              <ArrowRight size={24} color="var(--primary-neon)" strokeWidth={2.5} />
            </Link>
            
            <Link 
              to="/distribuicao" 
              className="card card-hover" 
              style={{ 
                padding: '28px', 
                display: 'flex', 
                alignItems: 'center',
                justifyContent: 'space-between',
                textDecoration: 'none',
                border: '1px solid var(--glass-border)',
                transition: 'all 0.3s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                <div style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '16px',
                  background: 'var(--primary-dark)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Truck size={26} color="var(--primary-neon)" strokeWidth={2.5} />
                </div>
                <div>
                  <span style={{ 
                    fontWeight: '800', 
                    fontSize: '1.1rem', 
                    display: 'block',
                    color: 'var(--primary-dark)',
                    marginBottom: '4px'
                  }}>
                    Roteiro de Distribuição
                  </span>
                  <span style={{ 
                    fontSize: '0.85rem', 
                    color: 'var(--support-green-light)', 
                    fontWeight: '500'
                  }}>
                    Controle logístico e ficha de carga
                  </span>
                </div>
              </div>
              <ArrowRight size={24} color="var(--primary-neon)" strokeWidth={2.5} />
            </Link>
          </div>
        </section>

        {/* Insights */}
        <section>
          <h3 style={{ 
            fontSize: '0.7rem', 
            textTransform: 'uppercase', 
            letterSpacing: '0.15em', 
            marginBottom: '20px', 
            color: 'var(--support-green-light)',
            fontWeight: '800'
          }}>
            INSIGHTS OPERACIONAIS
          </h3>
          
          <div className="card" style={{ 
            background: 'var(--support-beige-yellow)', 
            border: 'none',
            padding: '28px'
          }}>
            <div style={{ 
              display: 'flex', 
              gap: '16px', 
              alignItems: 'flex-start', 
              padding: '24px', 
              background: 'rgba(255,255,255,0.7)', 
              borderRadius: '16px',
              marginBottom: '20px'
            }}>
              <div style={{
                width: '48px',
                height: '48px',
                borderRadius: '14px',
                background: 'var(--primary-dark)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <CheckCircle size={26} color="var(--primary-neon)" strokeWidth={2.5} />
              </div>
              <div>
                <p style={{ 
                  fontSize: '1.05rem', 
                  fontWeight: '800', 
                  color: 'var(--primary-dark)', 
                  marginBottom: '6px'
                }}>
                  Sistema Operacional
                </p>
                <p style={{ 
                  fontSize: '0.9rem', 
                  color: 'var(--support-green-light)', 
                  fontWeight: '500', 
                  lineHeight: '1.5'
                }}>
                  Dados validados e sincronizados em tempo real.
                </p>
              </div>
            </div>
            
            <div style={{ 
              padding: '24px', 
              background: 'var(--primary-dark)', 
              borderRadius: '16px', 
              color: 'white',
              position: 'relative',
              overflow: 'hidden'
            }}>
              <div style={{ position: 'relative', zIndex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                  <TrendingUp size={18} color="var(--primary-neon)" strokeWidth={2.5} />
                  <span style={{ 
                    fontSize: '0.65rem', 
                    fontWeight: '800', 
                    opacity: 0.6, 
                    textTransform: 'uppercase',
                    letterSpacing: '0.1em'
                  }}>
                    DICA DE EFICIÊNCIA
                  </span>
                </div>
                <p style={{ 
                  fontSize: '0.95rem', 
                  fontWeight: '500', 
                  lineHeight: '1.6'
                }}>
                  Dados precisos na distribuição podem reduzir custos operacionais em até 15%.
                </p>
              </div>
              <div style={{
                position: 'absolute',
                bottom: '-15px',
                right: '-15px',
                width: '100px',
                height: '100px',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(118, 171, 61, 0.15) 0%, transparent 70%)',
                pointerEvents: 'none'
              }} />
            </div>
          </div>
        </section>
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <div className="modal-overlay" onClick={() => setShowSettings(false)}>
          <div className="modal-box reveal" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
               <div>
                 <h3 style={{ fontSize: '1.4rem', marginBottom: '4px', fontWeight: '900' }}>Configurações Logísticas</h3>
                 <p style={{ fontSize: '0.9rem', color: 'var(--support-green-light)', fontWeight: '500' }}>
                   Ajuste os parâmetros operacionais
                 </p>
               </div>
               <button onClick={() => setShowSettings(false)} className="menu-toggle">
                 <X size={20} />
               </button>
            </div>
            
            <div style={{ marginBottom: '24px' }}>
              <label style={{ 
                display: 'block', 
                marginBottom: '10px',
                fontSize: '0.75rem',
                fontWeight: '800',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                color: 'var(--support-green-light)'
              }}>
                Peso Padrão do Saco (KG)
              </label>
              <input 
                type="number" 
                className="input-field"
                value={editBagWeight}
                onChange={e => setEditBagWeight(Number(e.target.value))}
                style={{ fontSize: '1rem', padding: '16px 18px' }}
              />
            </div>

            <div style={{ marginBottom: '40px' }}>
              <label style={{ 
                display: 'block', 
                marginBottom: '10px',
                fontSize: '0.75rem',
                fontWeight: '800',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                color: 'var(--support-green-light)'
              }}>
                Capacidade do Veículo (KG)
              </label>
              <input 
                type="number" 
                className="input-field"
                value={editVehicleCapacity}
                onChange={e => setEditVehicleCapacity(Number(e.target.value))}
                style={{ fontSize: '1rem', padding: '16px 18px' }}
              />
            </div>

            <button 
              className="btn-primary" 
              style={{ width: '100%', justifyContent: 'center', padding: '18px' }} 
              onClick={handleUpdateSettings}
            >
              <CheckCircle size={20} />
              SALVAR CONFIGURAÇÕES
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;