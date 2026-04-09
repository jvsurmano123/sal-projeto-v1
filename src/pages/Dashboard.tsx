import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Lot, Profile, Farm } from '../types';
import { 
  Users, 
  Truck, 
  Map as MapIcon, 
  TrendingUp,
  CheckCircle,
  ArrowRight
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

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)' }}>Carregando dados estratégicos...</div>;

  if (!profile?.farm_id) {
    return (
      <div style={{ height: 'calc(100vh - 96px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="card reveal" style={{ width: '420px', textAlign: 'center' }}>
          <div style={{ 
            width: '80px', height: '80px', background: 'var(--bg-beige-light)', borderRadius: '24px', 
            display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px',
            border: '1px solid var(--glass-border)'
          }}>
            <MapIcon size={40} color="var(--primary-neon)" />
          </div>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '12px' }}>Boas-vindas à Máxima</h2>
          <p style={{ color: 'var(--support-green)', marginBottom: '32px' }}>Para iniciar a gestão inteligente, cadastre o nome da sua fazenda.</p>
          <div style={{ marginBottom: '24px', textAlign: 'left' }}>
            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '8px', color: 'var(--support-green)', textTransform: 'uppercase' }}>NOME DA PROPRIEDADE</label>
            <input 
              type="text" 
              placeholder="Ex: Fazenda Santa Maria"
              value={newFarmName}
              onChange={(e) => setNewFarmName(e.target.value)}
              className="input-field"
            />
          </div>
          <button onClick={handleCreateFarm} className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
            ATUALIZAR E AVANÇAR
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
      <header style={{ marginBottom: '48px', position: 'relative' }}>
         <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 12px', background: 'var(--bg-beige-light)', borderRadius: '20px', marginBottom: '16px', border: '1px solid var(--glass-border)' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--primary-neon)' }}></div>
            <span style={{ fontSize: '0.7rem', fontWeight: '800', color: 'var(--primary-dark)', letterSpacing: '0.05em' }}>OPERAÇÃO ATIVA</span>
         </div>
        <h1 style={{ fontSize: '2.5rem', marginBottom: '8px' }}>{farm?.name}</h1>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <p style={{ color: 'var(--support-green)', fontSize: '1.1rem', fontWeight: '500' }}>Monitoramento de rebanho e controladoria logística</p>
          <button onClick={() => setShowSettings(true)} className="btn-primary" style={{ background: 'var(--bg-beige-light)', color: 'var(--primary-dark)', border: '1px solid var(--glass-border)' }}>
            Configurações Logísticas
          </button>
        </div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginBottom: '40px' }}>
        <div className="card" style={{ background: 'var(--primary-dark)', color: 'white', border: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
            <div style={{ width: '48px', height: '48px', background: 'rgba(255,255,255,0.1)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Users size={24} color="var(--primary-neon)" />
            </div>
            <span style={{ fontSize: '0.65rem', fontWeight: '800', border: '1px solid rgba(255,255,255,0.2)', padding: '4px 10px', borderRadius: '20px', letterSpacing: '0.05em' }}>REBANHO TOTAL</span>
          </div>
          <h2 style={{ fontSize: '3rem', marginBottom: '4px', letterSpacing: '-0.02em', color: 'white' }}>{totalAnimals}</h2>
          <p style={{ fontSize: '0.9rem', opacity: 0.6, fontWeight: '500' }}>Cabeças sob gestão direta</p>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
            <div style={{ width: '48px', height: '48px', background: 'rgba(118, 171, 61, 0.1)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Truck size={24} color="var(--primary-neon)" />
            </div>
            <span style={{ fontSize: '0.65rem', fontWeight: '800', color: 'var(--support-green)', border: '1px solid var(--glass-border)', padding: '4px 10px', borderRadius: '20px', letterSpacing: '0.05em' }}>DEMANDA / SEMANA</span>
          </div>
          <h2 style={{ fontSize: '3rem', marginBottom: '4px', letterSpacing: '-0.02em' }}>{totalWeeklyKg.toFixed(0)}<span style={{ fontSize: '1.2rem', marginLeft: '8px', opacity: 0.5 }}>kg</span></h2>
          <p style={{ fontSize: '0.9rem', color: 'var(--support-green)', fontWeight: '500' }}>Necessidade de suplemento total</p>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
            <div style={{ width: '48px', height: '48px', background: 'rgba(179, 128, 83, 0.1)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrendingUp size={24} color="var(--accent-brown)" />
            </div>
            <span style={{ fontSize: '0.65rem', fontWeight: '800', color: 'var(--support-green)', border: '1px solid var(--glass-border)', padding: '4px 10px', borderRadius: '20px', letterSpacing: '0.05em' }}>LOGÍSTICA PREVISTA</span>
          </div>
          <h2 style={{ fontSize: '3rem', marginBottom: '4px', letterSpacing: '-0.02em' }}>{Math.ceil(totalWeeklyKg / (farm?.bag_weight_kg || 30))}<span style={{ fontSize: '1.2rem', marginLeft: '8px', opacity: 0.5 }}>Sacos</span></h2>
          <p style={{ fontSize: '0.9rem', color: 'var(--support-green)', fontWeight: '500' }}>Volume de carga ({farm?.bag_weight_kg || 30}kg/sac)</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1fr', gap: '32px' }}>
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
            <h3 style={{ fontSize: '1.1rem', textTransform: 'uppercase', letterSpacing: '1px' }}>Ações Estratégicas</h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            <Link to="/pastos" className="nav-link" style={{ 
              background: '#fcfbf9', padding: '32px', height: 'auto', 
              flexDirection: 'column', alignItems: 'flex-start', color: 'var(--primary-dark)',
              border: '1px solid var(--glass-border)'
            }}>
              <MapIcon size={32} color="var(--primary-dark)" style={{ marginBottom: '16px' }} />
              <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: '800', fontSize: '1rem' }}>Mapeamento Tecnológico</span>
                <ArrowRight size={18} color="var(--primary-neon)" />
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--support-green)', marginTop: '8px', fontWeight: '500' }}>Gestão de polígonos e limites via KML</p>
            </Link>
            
            <Link to="/distribuicao" className="nav-link" style={{ 
              background: '#fcfbf9', padding: '32px', height: 'auto', 
              flexDirection: 'column', alignItems: 'flex-start', color: 'var(--primary-dark)',
              border: '1px solid var(--glass-border)'
            }}>
              <Truck size={32} color="var(--primary-dark)" style={{ marginBottom: '16px' }} />
              <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: '800', fontSize: '1rem' }}>Controle de Logística</span>
                <ArrowRight size={18} color="var(--primary-neon)" />
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--support-green)', marginTop: '8px', fontWeight: '500' }}>Verificar roteiro e ficha de carga</p>
            </Link>
          </div>
        </section>

        <section className="card" style={{ background: 'var(--bg-beige-light)', border: '1px solid var(--bg-beige)' }}>
          <h3 style={{ fontSize: '1.1rem', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '24px' }}>Status Operacional</h3>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start', padding: '20px', background: 'white', borderRadius: '16px', border: '1px solid rgba(0,0,0,0.03)' }}>
            <div style={{ padding: '10px', background: 'rgba(118, 171, 61, 0.1)', borderRadius: '12px' }}>
              <CheckCircle size={24} color="var(--primary-neon)" />
            </div>
            <div>
              <p style={{ fontSize: '0.9rem', fontWeight: '800', color: 'var(--primary-dark)', marginBottom: '4px' }}>Confiabilidade Alta</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--support-green)', fontWeight: '500', lineHeight: '1.4' }}>
                Todos os lotes possuem cálculos de consumo validados para a semana corrente.
              </p>
            </div>
          </div>
          
          <div style={{ marginTop: '24px', padding: '16px', background: 'var(--primary-dark)', borderRadius: '12px', color: 'white' }}>
            <p style={{ fontSize: '0.75rem', fontWeight: '700', opacity: 0.6, textTransform: 'uppercase', marginBottom: '8px' }}>Dica Pró</p>
            <p style={{ fontSize: '0.85rem', fontWeight: '500', lineHeight: '1.4' }}>
              Mantenha o KML atualizado para garantir que os capatazes visualizem os pastos corretos no campo.
            </p>
          </div>
        </section>
      </div>

      {showSettings && (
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
          <div className="card" style={{ width: '400px', border: '1px solid var(--glass-border)', boxShadow: '0 20px 40px rgba(0,0,0,0.1)' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '20px' }}>Configurações Logísticas</h3>
            
            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--primary-dark)', display: 'block', marginBottom: '8px' }}>
                Peso Padrão do Saco de Sal (kg)
              </label>
              <input 
                type="number" 
                className="input-field" 
                value={editBagWeight}
                onChange={e => setEditBagWeight(Number(e.target.value))}
              />
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--primary-dark)', display: 'block', marginBottom: '8px' }}>
                Capacidade do Veículo Trator/Camionete (kg)
              </label>
              <input 
                type="number" 
                className="input-field" 
                value={editVehicleCapacity}
                onChange={e => setEditVehicleCapacity(Number(e.target.value))}
              />
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button className="btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleUpdateSettings}>Salvar</button>
              <button className="btn-primary" style={{ flex: 1, justifyContent: 'center', background: 'transparent', color: 'var(--primary-dark)', border: '1px solid var(--glass-border)' }} onClick={() => setShowSettings(false)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
