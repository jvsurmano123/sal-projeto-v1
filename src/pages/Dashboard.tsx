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
  BarChart3
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePullToRefresh } from '../hooks/usePullToRefresh';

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

  const pulling = usePullToRefresh(async () => {
    await fetchData();
  });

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
        <div className="card reveal" style={{ maxWidth: '480px', textAlign: 'center', width: '100%', padding: '48px 32px' }}>
          <div className="icon-box" style={{ width: '80px', height: '80px', margin: '0 auto 32px', borderRadius: '24px', background: 'var(--primary-dark)' }}>
            <MapIcon size={40} color="var(--primary-neon)" />
          </div>
          <h2 style={{ fontSize: '2rem', marginBottom: '12px', color: 'var(--primary-dark)' }}>Excelência Máxima</h2>
          <p style={{ color: 'var(--support-green-light)', marginBottom: '32px', fontSize: '1.05rem', lineHeight: '1.5' }}>
            Seja bem-vindo. Vamos configurar sua primeira unidade de produção tecnológica.
          </p>
          <div style={{ marginBottom: '32px', textAlign: 'left' }}>
            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '10px', color: 'var(--primary-dark)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>NOME DA PROPRIEDADE</label>
            <input 
              type="text" 
              placeholder="Ex: Fazenda Horizonte Sustentável"
              value={newFarmName}
              onChange={(e) => setNewFarmName(e.target.value)}
              className="input-field"
              style={{ width: '100%', textAlign: 'left' }}
            />
          </div>
          <button onClick={handleCreateFarm} className="btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '18px', fontSize: '0.95rem' }}>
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
  const totalTrips = Math.ceil(totalWeeklyKg / (farm?.vehicle_capacity_kg || 1000));

  return (
    <div className="reveal page-container">
      {pulling && (
        <div className="pull-to-refresh-indicator">
          <Activity className="animate-spin" size={20} />
          <span>Sincronizando...</span>
        </div>
      )}
      <header className="page-header">
        <div>
          <div className="badge badge-success" style={{ marginBottom: '12px', gap: '8px', padding: '6px 12px' }}>
            <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'currentColor' }}></div>
            <span style={{ fontSize: '0.65rem', fontWeight: '800', letterSpacing: '0.08em' }}>OPERAÇÃO ATIVA</span>
          </div>
          <h1 className="page-title" style={{ marginBottom: '6px' }}>{farm?.name}</h1>
          <p className="page-subtitle" style={{ fontSize: '0.95rem' }}>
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
            height: 'fit-content',
            padding: '12px 20px',
            borderRadius: '12px'
          }}
        >
          <Settings size={18} />
          <span style={{ fontSize: '0.85rem' }}>Configurações</span>
        </button>
      </header>

      {/* Stats Grid */}
      <div className="section-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '40px' }}>
        {/* Card 1: Rebanho */}
        <div className="card" style={{ 
          background: 'var(--primary-dark)', 
          color: 'white',
          padding: '32px',
          position: 'relative',
          overflow: 'hidden'
        }}>
          <div style={{ position: 'absolute', top: '-20px', right: '-20px', opacity: 0.05 }}>
            <Users size={140} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', position: 'relative', zIndex: 1 }}>
            <div className="icon-box" style={{ background: 'rgba(255,255,255,0.1)', border: 'none', width: '48px', height: '48px' }}>
              <Users size={24} color="var(--primary-neon)" />
            </div>
            <span style={{ fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.1em', opacity: 0.6 }}>REBANHO TOTAL</span>
          </div>
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ fontSize: '3.2rem', fontWeight: '900', fontFamily: 'var(--font-display)', letterSpacing: '-0.03em', lineHeight: '1' }}>
              {totalAnimals.toLocaleString('pt-BR')}
            </div>
            <p style={{ fontSize: '0.85rem', opacity: 0.7, fontWeight: '500', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: 'var(--primary-neon)' }}>●</span> Cabeças sob gestão direta
            </p>
          </div>
        </div>

        {/* Card 2: Demanda */}
        <div className="card" style={{ padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
            <div className="icon-box" style={{ background: 'rgba(118, 171, 61, 0.1)', border: 'none', width: '48px', height: '48px' }}>
              <Package size={24} color="var(--primary-neon)" />
            </div>
            <span className="stat-label" style={{ marginBottom: 0 }}>DEMANDA SEMANAL</span>
          </div>
          <div>
            <div style={{ fontSize: '3.2rem', fontWeight: '900', fontFamily: 'var(--font-display)', letterSpacing: '-0.03em', lineHeight: '1', color: 'var(--primary-dark)' }}>
              {totalWeeklyKg.toFixed(0)}
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--support-green-light)', fontWeight: '600', marginTop: '8px' }}>
              kg de suplemento necessário
            </p>
          </div>
        </div>

        {/* Card 3: Logística */}
        <div className="card" style={{ padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
            <div className="icon-box" style={{ background: 'rgba(179, 128, 83, 0.1)', border: 'none', width: '48px', height: '48px' }}>
              <Truck size={24} color="var(--accent-brown)" />
            </div>
            <span className="stat-label" style={{ marginBottom: 0 }}>LOGÍSTICA</span>
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
              <span style={{ fontSize: '3.2rem', fontWeight: '900', fontFamily: 'var(--font-display)', letterSpacing: '-0.03em', lineHeight: '1', color: 'var(--primary-dark)' }}>
                {totalBags}
              </span>
              <span style={{ fontSize: '1rem', fontWeight: '600', color: 'var(--support-green-light)' }}>sacos</span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--support-green-light)', fontWeight: '500', marginTop: '8px' }}>
              ~{totalTrips} {totalTrips === 1 ? 'viagem' : 'viagens'} previstas
            </p>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="section-grid" style={{ gridTemplateColumns: '1.4fr 1fr', gap: '32px' }}>
        {/* Quick Actions */}
        <section className="card" style={{ padding: '0', overflow: 'hidden' }}>
          <div style={{ padding: '24px 28px', borderBottom: '1px solid var(--glass-border)', background: 'var(--white)' }}>
            <h3 style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px', color: 'var(--support-green-light)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BarChart3 size={16} />
              Ações Estratégicas
            </h3>
          </div>
          
          <div style={{ padding: '20px 28px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Link to="/pastos" className="card-hover" style={{ 
              background: 'var(--white)', padding: '24px', 
              display: 'flex', alignItems: 'center', color: 'var(--primary-dark)',
              border: '1px solid var(--glass-border)', borderRadius: '16px',
              justifyContent: 'space-between', textDecoration: 'none',
              transition: 'all 0.2s ease'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                <div className="icon-box" style={{ background: 'var(--primary-dark)', width: '56px', height: '56px', borderRadius: '14px' }}>
                  <MapIcon size={24} color="var(--primary-neon)" />
                </div>
                <div>
                  <span style={{ fontWeight: '800', fontSize: '1.05rem', display: 'block', marginBottom: '4px' }}>Mapeamento de Áreas</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--support-green-light)', fontWeight: '500' }}>Gestão de polígonos e limites via KML</span>
                </div>
              </div>
              <ArrowRight size={20} color="var(--primary-neon)" style={{ opacity: 0.6 }} />
            </Link>
            
            <Link to="/distribuicao" className="card-hover" style={{ 
              background: 'var(--white)', padding: '24px', 
              display: 'flex', alignItems: 'center', color: 'var(--primary-dark)',
              border: '1px solid var(--glass-border)', borderRadius: '16px',
              justifyContent: 'space-between', textDecoration: 'none',
              transition: 'all 0.2s ease'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                <div className="icon-box" style={{ background: 'var(--primary-dark)', width: '56px', height: '56px', borderRadius: '14px' }}>
                  <Truck size={24} color="var(--primary-neon)" />
                </div>
                <div>
                  <span style={{ fontWeight: '800', fontSize: '1.05rem', display: 'block', marginBottom: '4px' }}>Roteiro de Distribuição</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--support-green-light)', fontWeight: '500' }}>Controle logístico e ficha de carga</span>
                </div>
              </div>
              <ArrowRight size={20} color="var(--primary-neon)" style={{ opacity: 0.6 }} />
            </Link>

            <Link to="/rebanho" className="card-hover" style={{ 
              background: 'var(--white)', padding: '24px', 
              display: 'flex', alignItems: 'center', color: 'var(--primary-dark)',
              border: '1px solid var(--glass-border)', borderRadius: '16px',
              justifyContent: 'space-between', textDecoration: 'none',
              transition: 'all 0.2s ease'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                <div className="icon-box" style={{ background: 'var(--primary-dark)', width: '56px', height: '56px', borderRadius: '14px' }}>
                  <Users size={24} color="var(--primary-neon)" />
                </div>
                <div>
                  <span style={{ fontWeight: '800', fontSize: '1.05rem', display: 'block', marginBottom: '4px' }}>Gestão de Lotes</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--support-green-light)', fontWeight: '500' }}>Monitoramento de animais e nutrição</span>
                </div>
              </div>
              <ArrowRight size={20} color="var(--primary-neon)" style={{ opacity: 0.6 }} />
            </Link>
          </div>
        </section>

        {/* Insights & Tips */}
        <section className="card" style={{ padding: '0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '24px 28px', borderBottom: '1px solid var(--glass-border)', background: 'var(--white)' }}>
            <h3 style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px', color: 'var(--primary-dark)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Activity size={16} />
              Insights Operacionais
            </h3>
          </div>
          
          <div style={{ padding: '28px', flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ 
              display: 'flex', gap: '16px', alignItems: 'flex-start', 
              padding: '20px', background: 'var(--main-bg)', 
              borderRadius: '16px', border: '1px solid var(--glass-border)' 
            }}>
              <div className="icon-box" style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'var(--white)', border: 'none', flexShrink: 0 }}>
                <CheckCircle size={22} color="var(--primary-neon)" />
              </div>
              <div>
                <p style={{ fontSize: '0.95rem', fontWeight: '800', color: 'var(--primary-dark)', marginBottom: '4px' }}>Confiabilidade Máxima</p>
                <p style={{ fontSize: '0.85rem', color: 'var(--support-green-light)', fontWeight: '500', lineHeight: '1.5' }}>
                  Dados validados e sincronizados para a operação atual.
                </p>
              </div>
            </div>
            
            <div style={{ 
              padding: '24px', background: 'var(--primary-dark)', 
              borderRadius: '16px', color: 'white', position: 'relative', 
              overflow: 'hidden', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center'
            }}>
              <p style={{ fontSize: '0.65rem', fontWeight: '800', opacity: 0.5, textTransform: 'uppercase', marginBottom: '12px', letterSpacing: '1px' }}>Dica de Eficiência</p>
              <p style={{ fontSize: '1rem', fontWeight: '600', lineHeight: '1.5', position: 'relative', zIndex: 1, marginBottom: '16px' }}>
                O uso de dados precisos na distribuição pode reduzir custos em até 15%.
              </p>
              <div style={{ position: 'absolute', bottom: '-15px', right: '-15px', opacity: 0.08 }}>
                <TrendingUp size={100} />
              </div>
            </div>
          </div>
        </section>
      </div>

      {showSettings && (
        <div className="modal-overlay" onClick={() => setShowSettings(false)}>
          <div className="modal-box reveal" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '28px' }}>
               <div>
                 <h3 style={{ fontSize: '1.2rem', marginBottom: '4px' }}>Configurações Logísticas</h3>
                 <p style={{ fontSize: '0.85rem', color: 'var(--support-green-light)' }}>Ajuste os parâmetros da frota e embalagem.</p>
               </div>
               <button onClick={() => setShowSettings(false)} className="menu-toggle"><X size={20} /></button>
            </div>
            
            <div style={{ marginBottom: '24px' }}>
              <label className="text-overline" style={{ display: 'block', marginBottom: '10px' }}>
                Peso Padrão do Saco (KG)
              </label>
              <input 
                type="number" 
                className="input-field"
                value={editBagWeight}
                onChange={e => setEditBagWeight(Number(e.target.value))}
                style={{ fontSize: '1rem', padding: '14px 16px' }}
              />
            </div>

            <div style={{ marginBottom: '36px' }}>
              <label className="text-overline" style={{ display: 'block', marginBottom: '10px' }}>
                Capacidade do Veículo (KG)
              </label>
              <input 
                type="number" 
                className="input-field"
                value={editVehicleCapacity}
                onChange={e => setEditVehicleCapacity(Number(e.target.value))}
                style={{ fontSize: '1rem', padding: '14px 16px' }}
              />
            </div>

            <button className="btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '16px' }} onClick={handleUpdateSettings}>
              SALVAR CONFIGURAÇÕES
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;