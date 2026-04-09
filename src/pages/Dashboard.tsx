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
  Activity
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
      <header style={{ marginBottom: '60px' }}>
         <div className="badge badge-success" style={{ marginBottom: '20px', gap: '8px' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'currentColor' }}></div>
            <span style={{ fontSize: '0.7rem', fontWeight: '800', letterSpacing: '0.1em' }}>SISTEMA OPERACIONAL ATIVO</span>
         </div>
        
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '24px' }}>
          <div>
            <h1 style={{ fontSize: '3.5rem', marginBottom: '8px', lineHeight: '1' }}>{farm?.name}</h1>
            <p style={{ color: 'var(--support-green-light)', fontSize: '1.25rem', fontWeight: '500', maxWidth: '600px' }}>
              Ecossistema digital de inteligência pecuária e gestão de alta precisão.
            </p>
          </div>
          <button onClick={() => setShowSettings(true)} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '10px', borderRadius: '14px' }}>
            <Settings size={18} />
            Configurações Logísticas
          </button>
        </div>
      </header>

      <div className="grid-container" style={{ marginBottom: '40px' }}>
        <div className="card" style={{ background: 'var(--primary-dark)', color: 'white' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px' }}>
            <div className="icon-box" style={{ background: 'rgba(255,255,255,0.1)' }}>
              <Users size={24} color="var(--primary-neon)" />
            </div>
            <span style={{ fontSize: '0.7rem', fontWeight: '800', border: '1px solid rgba(255,255,255,0.2)', padding: '6px 14px', borderRadius: '20px', color: 'rgba(255,255,255,0.8)' }}>REBANHO TOTAL</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
            <h2 style={{ fontSize: '4.5rem', color: 'white' }}>{totalAnimals}</h2>
            <span style={{ fontSize: '1.2rem', opacity: 0.5, fontWeight: '700' }}>U.A.</span>
          </div>
          <p style={{ fontSize: '1rem', opacity: 0.6, fontWeight: '500' }}>Cabeças sob gestão direta</p>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px' }}>
            <div className="icon-box" style={{ background: 'rgba(118, 171, 61, 0.1)' }}>
              <Truck size={24} color="var(--primary-neon)" />
            </div>
            <span style={{ fontSize: '0.7rem', fontWeight: '800', color: 'var(--primary-dark)', border: '1px solid var(--glass-border)', padding: '6px 14px', borderRadius: '20px' }}>DEMANDA / SEMANA</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
            <h2 style={{ fontSize: '4.5rem' }}>{totalWeeklyKg.toFixed(0)}</h2>
            <span style={{ fontSize: '1.5rem', opacity: 0.4, fontWeight: '800' }}>KG</span>
          </div>
          <p style={{ fontSize: '1rem', color: 'var(--support-green-light)', fontWeight: '500' }}>Necessidade de suplemento</p>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px' }}>
            <div className="icon-box" style={{ background: 'rgba(179, 128, 83, 0.1)' }}>
              <TrendingUp size={24} color="var(--accent-brown)" />
            </div>
            <span style={{ fontSize: '0.7rem', fontWeight: '800', color: 'var(--primary-dark)', border: '1px solid var(--glass-border)', padding: '6px 14px', borderRadius: '20px' }}>LOGÍSTICA PREVISTA</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
            <h2 style={{ fontSize: '4.5rem' }}>{Math.ceil(totalWeeklyKg / (farm?.bag_weight_kg || 30))}</h2>
            <span style={{ fontSize: '1.5rem', opacity: 0.4, fontWeight: '800' }}>Sacos</span>
          </div>
          <p style={{ fontSize: '1rem', color: 'var(--support-green-light)', fontWeight: '500' }}>Volume de carga estimado</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '32px' }}>
        <section className="card">
          <h3 style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '32px', color: 'var(--support-green-light)' }}>Ações Estratégicas</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px' }}>
            <Link to="/pastos" className="nav-link" style={{ 
              background: 'var(--main-bg)', padding: '24px', height: 'auto', 
              alignItems: 'center', color: 'var(--primary-dark)',
              border: '1px solid var(--glass-border)', borderRadius: '18px',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                <div className="icon-box" style={{ background: 'var(--primary-dark)', width: '56px', height: '56px' }}>
                  <MapIcon size={24} />
                </div>
                <div>
                  <span style={{ fontWeight: '800', fontSize: '1.1rem', display: 'block' }}>Mapeamento de Áreas</span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--support-green-light)', fontWeight: '500' }}>Gestão de polígonos e limites via KML</span>
                </div>
              </div>
              <ArrowRight size={24} color="var(--primary-neon)" />
            </Link>
            
            <Link to="/distribuicao" className="nav-link" style={{ 
              background: 'var(--main-bg)', padding: '24px', height: 'auto', 
              alignItems: 'center', color: 'var(--primary-dark)',
              border: '1px solid var(--glass-border)', borderRadius: '18px',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                <div className="icon-box" style={{ background: 'var(--primary-dark)', width: '56px', height: '56px' }}>
                  <Truck size={24} />
                </div>
                <div>
                  <span style={{ fontWeight: '800', fontSize: '1.1rem', display: 'block' }}>Roteiro de Distribuição</span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--support-green-light)', fontWeight: '500' }}>Controle de lotística e ficha de carga</span>
                </div>
              </div>
              <ArrowRight size={24} color="var(--primary-neon)" />
            </Link>
          </div>
        </section>

        <section className="card" style={{ background: 'var(--support-beige-yellow)', border: 'none' }}>
          <h3 style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '32px', color: 'var(--primary-dark)' }}>Status Operacional</h3>
          <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start', padding: '24px', background: 'rgba(255,255,255,0.6)', borderRadius: '20px', border: '1px solid var(--white)', marginBottom: '24px' }}>
            <div className="icon-box" style={{ width: '52px', height: '52px', borderRadius: '14px' }}>
              <CheckCircle size={28} />
            </div>
            <div>
              <p style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--primary-dark)', marginBottom: '4px' }}>Confiabilidade Máxima</p>
              <p style={{ fontSize: '0.9rem', color: 'var(--support-green-light)', fontWeight: '600', lineHeight: '1.5' }}>
                Os dados de consumo estão validados e sincronizados para a operação atual.
              </p>
            </div>
          </div>
          
          <div style={{ padding: '24px', background: 'var(--primary-dark)', borderRadius: '18px', color: 'white', position: 'relative', overflow: 'hidden' }}>
            <p style={{ fontSize: '0.7rem', fontWeight: '800', opacity: 0.5, textTransform: 'uppercase', marginBottom: '12px', letterSpacing: '1px' }}>Dica Tecnológica</p>
            <p style={{ fontSize: '1rem', fontWeight: '500', lineHeight: '1.6', position: 'relative', zIndex: 1 }}>
              O uso de dados precisos na distribuição pode reduzir custos operacionais em até 15% através da otimização de rotas.
            </p>
            <Activity style={{ position: 'absolute', bottom: '-10px', right: '-10px', opacity: 0.1, transform: 'scale(1.5)' }} size={100} />
          </div>
        </section>
      </div>

      {showSettings && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(40, 59, 47, 0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          backdropFilter: 'blur(8px)',
          padding: '20px'
        }} onClick={() => setShowSettings(false)}>
          <div className="card reveal" style={{ maxWidth: '440px', width: '100%', boxShadow: '0 32px 64px rgba(0,0,0,0.2)' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
               <h3 style={{ fontSize: '1.25rem' }}>Configurações Logísticas</h3>
               <button onClick={() => setShowSettings(false)} className="menu-toggle"><ArrowRight style={{ rotate: '180deg' }} /></button>
            </div>
            
            <div style={{ marginBottom: '24px' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--support-green-light)', display: 'block', marginBottom: '10px', textTransform: 'uppercase' }}>
                Peso Padrão do Saco (KG)
              </label>
              <input 
                type="number" 
                className="btn-secondary" 
                style={{ width: '100%', textAlign: 'left', cursor: 'text' }}
                value={editBagWeight}
                onChange={e => setEditBagWeight(Number(e.target.value))}
              />
            </div>

            <div style={{ marginBottom: '40px' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--support-green-light)', display: 'block', marginBottom: '10px', textTransform: 'uppercase' }}>
                Capacidade do Veículo (KG)
              </label>
              <input 
                type="number" 
                className="btn-secondary" 
                style={{ width: '100%', textAlign: 'left', cursor: 'text' }}
                value={editVehicleCapacity}
                onChange={e => setEditVehicleCapacity(Number(e.target.value))}
              />
            </div>

            <div style={{ display: 'flex', gap: '16px' }}>
              <button className="btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleUpdateSettings}>SALVAR CONFIGURAÇÕES</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;

