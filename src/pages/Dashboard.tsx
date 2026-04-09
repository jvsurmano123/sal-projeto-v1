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
  X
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
        <div className="card reveal" style={{ maxWidth: '480px', textAlign: 'center', width: '100%' }}>
          <div className="icon-box" style={{ width: '80px', height: '80px', margin: '0 auto 32px', borderRadius: '24px' }}>
            <MapIcon size={40} />
          </div>
          <h2 style={{ fontSize: '2rem', marginBottom: '16px' }}>Excelência Máxima</h2>
          <p style={{ color: 'var(--support-green-light)', marginBottom: '32px', fontSize: '1.1rem' }}>
            Seja bem-vindo. Vamos configurar sua primeira unidade de produção tecnológica.
          </p>
          <div style={{ marginBottom: '32px', textAlign: 'left' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', marginBottom: '10px', color: 'var(--primary-dark)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>NOME DA PROPRIEDADE</label>
            <input 
              type="text" 
              placeholder="Ex: Fazenda Horizonte Sustentável"
              value={newFarmName}
              onChange={(e) => setNewFarmName(e.target.value)}
              className="btn-secondary"
              style={{ width: '100%', textAlign: 'left', cursor: 'text' }}
            />
          </div>
          <button onClick={handleCreateFarm} className="btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '18px' }}>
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

  return (
    <div className="reveal">
      <header className="page-header">
        <div>
          <div className="badge badge-success" style={{ marginBottom: '16px', gap: '8px' }}>
            <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'currentColor' }}></div>
            <span style={{ fontSize: '0.65rem', fontWeight: '800', letterSpacing: '0.1em' }}>OPERAÇÃO ATIVA</span>
          </div>
          <h1 className="page-title">{farm?.name}</h1>
          <p className="page-subtitle">
            Ecossistema digital de inteligência pecuária e gestão de alta precisão.
          </p>
        </div>
        <button onClick={() => setShowSettings(true)} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '10px', height: 'fit-content' }}>
          <Settings size={18} />
          Configurações Logísticas
        </button>
      </header>

      <div className="section-grid section-grid-3" style={{ marginBottom: '48px' }}>
        <div className="card" style={{ background: 'var(--primary-dark)', color: 'white' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div className="icon-box" style={{ background: 'rgba(255,255,255,0.1)' }}>
              <Users size={22} color="var(--primary-neon)" />
            </div>
            <span className="stat-label" style={{ color: 'rgba(255,255,255,0.5)', marginBottom: 0 }}>REBANHO TOTAL</span>
          </div>
          <div style={{ marginTop: '24px' }}>
            <div className="stat-value" style={{ color: 'white' }}>
              {totalAnimals} <span>U.A.</span>
            </div>
            <p style={{ fontSize: '0.85rem', opacity: 0.6, fontWeight: '500', marginTop: '8px' }}>Cabeças sob gestão direta</p>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div className="icon-box" style={{ background: 'rgba(118, 171, 61, 0.1)' }}>
              <Truck size={22} color="var(--primary-neon)" />
            </div>
            <span className="stat-label" style={{ marginBottom: 0 }}>DEMANDA / SEMANA</span>
          </div>
          <div style={{ marginTop: '24px' }}>
            <div className="stat-value">
              {totalWeeklyKg.toFixed(0)} <span>KG</span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--support-green-light)', fontWeight: '500', marginTop: '8px' }}>Necessidade de suplemento</p>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div className="icon-box" style={{ background: 'rgba(179, 128, 83, 0.1)' }}>
              <TrendingUp size={22} color="var(--accent-brown)" />
            </div>
            <span className="stat-label" style={{ marginBottom: 0 }}>LOGÍSTICA PREVISTA</span>
          </div>
          <div style={{ marginTop: '24px' }}>
            <div className="stat-value">
              {Math.ceil(totalWeeklyKg / (farm?.bag_weight_kg || 30))} <span>Sacos</span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--support-green-light)', fontWeight: '500', marginTop: '8px' }}>Volume de carga estimado</p>
          </div>
        </div>
      </div>

      <div className="section-grid">
        <section className="card">
          <h3 style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px', marginBottom: '24px', color: 'var(--support-green-light)' }}>Ações Estratégicas</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Link to="/pastos" className="card-hover" style={{ 
              background: 'var(--white)', padding: '20px', 
              display: 'flex', alignItems: 'center', color: 'var(--primary-dark)',
              border: '1px solid var(--glass-border)', borderRadius: '14px',
              justifyContent: 'space-between', textDecoration: 'none'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div className="icon-box" style={{ background: 'var(--primary-dark)', width: '48px', height: '48px' }}>
                  <MapIcon size={20} />
                </div>
                <div>
                  <span style={{ fontWeight: '800', fontSize: '1rem', display: 'block' }}>Mapeamento de Áreas</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--support-green-light)', fontWeight: '500' }}>Gestão de polígonos e limites via KML</span>
                </div>
              </div>
              <ArrowRight size={20} color="var(--primary-neon)" />
            </Link>
            
            <Link to="/distribuicao" className="card-hover" style={{ 
              background: 'var(--white)', padding: '20px', 
              display: 'flex', alignItems: 'center', color: 'var(--primary-dark)',
              border: '1px solid var(--glass-border)', borderRadius: '14px',
              justifyContent: 'space-between', textDecoration: 'none'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div className="icon-box" style={{ background: 'var(--primary-dark)', width: '48px', height: '48px' }}>
                  <Truck size={20} />
                </div>
                <div>
                  <span style={{ fontWeight: '800', fontSize: '1rem', display: 'block' }}>Roteiro de Distribuição</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--support-green-light)', fontWeight: '500' }}>Controle logístico e ficha de carga</span>
                </div>
              </div>
              <ArrowRight size={20} color="var(--primary-neon)" />
            </Link>
          </div>
        </section>

        <section className="card" style={{ background: 'var(--support-beige-yellow)', border: 'none' }}>
          <h3 style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px', marginBottom: '24px', color: 'var(--primary-dark)' }}>Insights Operacionais</h3>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start', padding: '20px', background: 'rgba(255,255,255,0.6)', borderRadius: '16px', border: '1px solid var(--white)', marginBottom: '20px' }}>
            <div className="icon-box" style={{ width: '44px', height: '44px', borderRadius: '12px' }}>
              <CheckCircle size={24} />
            </div>
            <div>
              <p style={{ fontSize: '1rem', fontWeight: '800', color: 'var(--primary-dark)', marginBottom: '4px' }}>Confiabilidade Máxima</p>
              <p style={{ fontSize: '0.85rem', color: 'var(--support-green-light)', fontWeight: '600', lineHeight: '1.4' }}>
                Dados validados e sincronizados para a operação atual.
              </p>
            </div>
          </div>
          
          <div style={{ padding: '20px', background: 'var(--primary-dark)', borderRadius: '16px', color: 'white', position: 'relative', overflow: 'hidden' }}>
            <p style={{ fontSize: '0.6rem', fontWeight: '800', opacity: 0.5, textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '1px' }}>Dica de Eficiência</p>
            <p style={{ fontSize: '0.9rem', fontWeight: '500', lineHeight: '1.5', position: 'relative', zIndex: 1 }}>
              O uso de dados precisos na distribuição pode reduzir custos em até 15%.
            </p>
            <Activity style={{ position: 'absolute', bottom: '-10px', right: '-10px', opacity: 0.1, transform: 'scale(1.2)' }} size={80} />
          </div>
        </section>
      </div>

      {showSettings && (
        <div className="modal-overlay" onClick={() => setShowSettings(false)}>
          <div className="modal-box reveal" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
               <h3 style={{ fontSize: '1.1rem' }}>Configurações Logísticas</h3>
               <button onClick={() => setShowSettings(false)} className="menu-toggle"><X size={20} /></button>
            </div>
            
            <div style={{ marginBottom: '20px' }}>
              <label className="text-overline" style={{ display: 'block', marginBottom: '8px' }}>
                Peso Padrão do Saco (KG)
              </label>
              <input 
                type="number" 
                className="input-field"
                value={editBagWeight}
                onChange={e => setEditBagWeight(Number(e.target.value))}
              />
            </div>

            <div style={{ marginBottom: '32px' }}>
              <label className="text-overline" style={{ display: 'block', marginBottom: '8px' }}>
                Capacidade do Veículo (KG)
              </label>
              <input 
                type="number" 
                className="input-field"
                value={editVehicleCapacity}
                onChange={e => setEditVehicleCapacity(Number(e.target.value))}
              />
            </div>

            <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleUpdateSettings}>SALVAR CONFIGURAÇÕES</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;

