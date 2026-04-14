import React, { useState, useEffect, useMemo } from 'react';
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
  BarChart3,
  FileText
} from 'lucide-react';
import DeliverySchedule from '../components/DeliverySchedule';
import TransferApprovals from '../components/transfers/TransferApprovals';
import { TransferService } from '../services/transferService';
import { Link } from 'react-router-dom';
import { usePullToRefresh } from '../hooks/usePullToRefresh';
import { useToast } from '../hooks/useToast';
import { useOfflineData } from '../hooks/useOfflineData';

interface DashboardProps {
  profile: Profile | null;
}

const Dashboard: React.FC<DashboardProps> = ({ profile }) => {
  const [newFarmName, setNewFarmName] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [editBagWeight, setEditBagWeight] = useState(30);
  const [editVehicleCapacity, setEditVehicleCapacity] = useState(1000);
  const { showToast } = useToast();
  
  // Chave de contexto para particionamento de cache offline
  const contextKey = profile?.role === 'foreman' 
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}` 
    : (profile?.role || 'guest');

  const { 
    data: lots, 
    loading: lotsLoading, 
    refresh: refreshLots 
  } = useOfflineData<Lot>({
    key: `lots_${profile?.farm_id}_${contextKey}`,
    tableName: 'lots',
    select: '*',
    filter: (q) => {
      let query = q.eq('farm_id', profile?.farm_id);
      // O RLS já cuida de filtrar os lotes pelos retiros permitidos para o Capataz.
      // Adicionamos apenas o filtro de farm_id para garantir consistência.
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id
  });

  const { data: retiros, loading: retirosLoading } = useOfflineData<any>({
    key: `retiros_${profile?.farm_id}_${contextKey}`,
    tableName: 'retiros',
    filter: (q) => {
      let query = q.eq('farm_id', profile?.farm_id).order('name');
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id
  });

  const { data: pastures, loading: pasturesLoading } = useOfflineData<any>({
    key: `pastures_${profile?.farm_id}_${contextKey}`,
    tableName: 'pastures',
    filter: (q) => {
      let query = q.select('*, retiros!inner(*)').eq('retiros.farm_id', profile?.farm_id);
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('retiro_id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id
  });

  const { 
    data: farms, 
    loading: farmLoading, 
    refresh: refreshFarm 
  } = useOfflineData<Farm>({
    key: `farm_${profile?.farm_id}`, // Farm info is global for the farm
    tableName: 'farms',
    filter: (q) => q.eq('id', profile?.farm_id),
    dependencies: [profile?.farm_id],
    enabled: !!profile?.farm_id
  });

  const { 
    data: supplements, 
    loading: supplementsLoading 
  } = useOfflineData<any>({
    key: `supplements_${profile?.farm_id}`,
    tableName: 'supplements',
    filter: (q) => q.eq('farm_id', profile?.farm_id),
    dependencies: [profile?.farm_id],
    enabled: !!profile?.farm_id
  });

  const farm = farms.length > 0 ? farms[0] : null;
  const loading = lotsLoading || farmLoading || retirosLoading || pasturesLoading || supplementsLoading;

  // Enriquecemos os dados dos lotes com os dados das tabelas relacionadas
  // Isso resolve problemas de RLS em junções (joins) e garante consistência offline
  // Movido para o topo para respeitar as 'Rules of Hooks'
  const enrichedLots = useMemo(() => {
    return lots.map(l => {
      const pasture = pastures.find(p => p.id === l.pasture_id);
      const suppl = supplements.find(s => s.id === l.supplement_id);
      return {
        ...l,
        pastures: pasture || null, // Atribui como 'pastures' para manter compatibilidade com componentes que esperam o join
        supplements: suppl || null
      };
    });
  }, [lots, pastures, supplements]);

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchCount = async () => {
      if (profile?.id && profile.role === 'foreman') {
        await TransferService.contarAprovacoesPendentes(
          profile.id,
          profile.retiro_ids
        );
      }
    };
    fetchCount();

    // Inscrição em Tempo Real (Realtime)
    let subscription: any;
    if (profile?.id && profile.role === 'foreman') {
      subscription = TransferService.subscribeApprovals(
        profile.id,
        profile.retiro_ids,
        () => {
          fetchCount();
          window.dispatchEvent(new CustomEvent('update-approvals-count'));
        }
      );
    }

    const handleUpdate = () => fetchCount();
    window.addEventListener('update-approvals-count', handleUpdate);
    
    return () => {
      window.removeEventListener('update-approvals-count', handleUpdate);
      if (subscription) subscription.unsubscribe();
    };
  }, [profile?.id, profile?.role, profile?.retiro_ids?.join(',')]);

  useEffect(() => {
    if (farm) {
      setEditBagWeight(farm.bag_weight_kg || 30);
      setEditVehicleCapacity(farm.vehicle_capacity_kg || 1000);
    }
  }, [farm]);

  const pulling = usePullToRefresh(async () => {
    await Promise.all([refreshLots(), refreshFarm()]);
  });

  const handleUpdateSettings = async () => {
    if (!farm) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('farms')
        .update({
          bag_weight_kg: editBagWeight,
          vehicle_capacity_kg: editVehicleCapacity
        })
        .eq('id', farm.id);

      if (error) throw error;
      showToast('Configurações atualizadas!', 'success');
      await refreshFarm();
      setShowSettings(false);
    } catch (err) {
      console.error(err);
      showToast('Erro ao atualizar configurações', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateFarm = async () => {
    if (!profile?.id || !newFarmName.trim()) return;
    setIsSubmitting(true);
    try {
      // 1. Criar fazenda
      const { data: newFarm, error: farmError } = await supabase
        .from('farms')
        .insert([{ name: newFarmName.trim(), owner_id: profile.id }])
        .select()
        .single();

      if (farmError) throw farmError;

      // 2. Vincular usuário à fazenda
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ farm_id: newFarm.id, role: 'admin' })
        .eq('id', profile.id);

      if (profileError) throw profileError;

      showToast('Fazenda criada com sucesso!', 'success');
      window.location.reload(); 
    } catch (err) {
      console.error(err);
      showToast('Erro ao criar fazenda', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 🛡️ SEGURANÇA: Rede de proteção para evitar que convidados caiam na tela de "Criar Fazenda"
  useEffect(() => {
    const autoLinkIfInvited = async () => {
      const storedInvite = localStorage.getItem('pending_invite');
      if (profile && !profile.farm_id && storedInvite) {
        setIsSubmitting(true);
        console.log('Detectado convite pendente. Tentando vínculo automático...');
        
        try {
          const { error } = await supabase
            .from('profiles')
            .update({ farm_id: storedInvite, role: 'cowboy' })
            .eq('id', profile.id);

          if (!error) {
            localStorage.removeItem('pending_invite');
            window.location.reload(); // Recarrega para obter o novo perfil vinculado
          }
        } catch (err) {
          console.error('Falha no auto-vínculo:', err);
        } finally {
          setIsSubmitting(false);
        }
      }
    };
    
    autoLinkIfInvited();
  }, [profile]);

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '80vh' }}>
      <div className="reveal" style={{ textAlign: 'center' }}>
        <Activity className="animate-pulse" size={48} color="var(--primary-neon)" />
        <p style={{ marginTop: '16px', fontWeight: '700', color: 'var(--text-secondary)' }}>Sincronizando inteligência...</p>
      </div>
    </div>
  );

  if (!profile?.farm_id) {
    return (
      <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--padding-page-mobile)' }}>
        <div className="card reveal onboarding-card" style={{ maxWidth: '480px', textAlign: 'center', width: '100%' }}>
          <div className="icon-box" style={{ width: '80px', height: '80px', margin: '0 auto 32px', borderRadius: '24px', background: 'var(--primary-dark)' }}>
            <MapIcon size={40} color="var(--primary-neon)" />
          </div>
          <h2 className="responsive-title" style={{ marginBottom: '12px', color: 'var(--text-primary)' }}>Excelência Máxima</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '32px', fontSize: '1.05rem', lineHeight: '1.5' }}>
            Seja bem-vindo. Vamos configurar sua primeira unidade de produção tecnológica.
          </p>
          <div style={{ marginBottom: '32px', textAlign: 'left' }}>
            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', marginBottom: '10px', color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>NOME DA PROPRIEDADE</label>
            <input 
              type="text" 
              placeholder="Ex: Fazenda Horizonte Sustentável"
              value={newFarmName}
              onChange={(e) => setNewFarmName(e.target.value)}
              className="input-field"
              style={{ width: '100%', textAlign: 'left' }}
            />
          </div>
          <button 
            onClick={handleCreateFarm} 
            className="btn-primary" 
            style={{ width: '100%', justifyContent: 'center', padding: '18px', fontSize: '0.95rem' }}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'PROCESSANDO...' : 'INICIAR GESTÃO ESTRATÉGICA'}
          </button>
        </div>
      </div>
    );
  }

  const totalAnimals = enrichedLots.reduce((acc, l) => acc + (l.animal_count || 0), 0);
  const totalWeeklyKg = enrichedLots.reduce((acc, l) => {
    const consumption = (l as any).supplements?.consumption_g_day || 0;
    return acc + ((l.animal_count || 0) * consumption * 7) / 1000;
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
        <div className="header-main">
          <div className="badge badge-success" style={{ marginBottom: '12px', gap: '6px', padding: '4px 10px', display: 'inline-flex', alignItems: 'center' }}>
            <div className="badge-dot" />
            <span style={{ fontSize: '0.65rem', fontWeight: '800', letterSpacing: '0.08em' }}>OPERAÇÃO ATIVA</span>
          </div>
          <h1 className="page-title">{farm?.name}</h1>
          <p className="page-subtitle">
            Ecossistema digital de inteligência pecuária e gestão de alta precisão.
          </p>
        </div>
        <button 
          onClick={() => setShowSettings(true)} 
          className="btn-secondary settings-btn" 
        >
          <Settings size={18} />
          <span>Configurações</span>
        </button>
      </header>

      {/* Componente de Aprovações Pendentes (Somente Capataz) */}
      {profile?.role === 'foreman' && (
        <React.Suspense fallback={<div className="skeleton" style={{ height: '150px', marginBottom: '32px' }} />}>
          <div style={{ marginBottom: '32px' }}>
            <TransferApprovals profile={profile} />
          </div>
        </React.Suspense>
      )}

      {/* Stats Grid */}
      <div className="section-grid stats-grid">
        {/* Card 1: Rebanho */}
        <div className="card stat-card primary-theme">
          <div className="stat-bg-icon">
            <Users size={140} />
          </div>
          <div className="stat-header">
            <div className="icon-box stat-icon-box">
              <Users size={24} color="var(--primary-neon)" />
            </div>
            <span className="stat-label-mini">REBANHO TOTAL</span>
          </div>
          <div className="stat-body">
            <div className="stat-value">
              {totalAnimals.toLocaleString('pt-BR')}
            </div>
            <p className="stat-hint">
              <span className="hint-dot">●</span> Cabeças sob gestão direta
            </p>
          </div>
        </div>

        {/* Card 2: Demanda */}
        <div className="card stat-card">
          <div className="stat-header">
            <div className="icon-box stat-icon-box secondary">
              <Package size={24} color="var(--primary-neon)" />
            </div>
            <span className="stat-label-mini">DEMANDA SEMANAL</span>
          </div>
          <div className="stat-body">
            <div className="stat-value dark">
              {totalWeeklyKg.toFixed(0)}
            </div>
            <p className="stat-hint-green">
              kg de suplemento necessário
            </p>
          </div>
        </div>

        {/* Card 3: Logística */}
        <div className="card stat-card">
          <div className="stat-header">
            <div className="icon-box stat-icon-box accent">
              <Truck size={24} color="var(--accent-brown)" />
            </div>
            <span className="stat-label-mini">LOGÍSTICA</span>
          </div>
          <div className="stat-body">
            <div className="stat-value-group">
              <span className="stat-value dark">{totalBags}</span>
              <span className="stat-unit">sacos</span>
            </div>
            <p className="stat-hint-muted">
              ~{totalTrips} {totalTrips === 1 ? 'viagem' : 'viagens'} previstas
            </p>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="section-grid main-grid">
        {/* Quick Actions */}
        <section className="card" style={{ padding: '0', overflow: 'hidden' }}>
          <div className="card-header responsive-padding">
            <h3 style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px', color: 'var(--text-secondary)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BarChart3 size={16} />
              Ações Estratégicas
            </h3>
          </div>
          
          <div className="responsive-padding" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Link to="/pastos" className="card-hover quick-action-link">
              <div className="quick-action-content">
                <div className="icon-box action-icon">
                  <MapIcon size={24} color="var(--primary-neon)" />
                </div>
                <div>
                  <span className="action-title">Mapeamento</span>
                  <span className="action-subtitle">Limites via KML</span>
                </div>
              </div>
              <ArrowRight size={20} className="action-arrow" />
            </Link>
            
            <button 
              onClick={() => setShowReportModal(true)} 
              className="card-hover quick-action-link"
              style={{ background: 'none', border: 'none', width: '100%', textAlign: 'left', cursor: 'pointer' }}
            >
              <div className="quick-action-content">
                <div className="icon-box action-icon">
                  <FileText size={24} color="var(--primary-neon)" />
                </div>
                <div>
                  <span className="action-title">Gerar Escala</span>
                  <span className="action-subtitle">Relatório em PDF</span>
                </div>
              </div>
              <ArrowRight size={20} className="action-arrow" />
            </button>

            <Link to="/rebanho" className="card-hover quick-action-link">
              <div className="quick-action-content">
                <div className="icon-box action-icon">
                  <Users size={24} color="var(--primary-neon)" />
                </div>
                <div>
                  <span className="action-title">Lotes</span>
                  <span className="action-subtitle">Nutrição animal</span>
                </div>
              </div>
              <ArrowRight size={20} className="action-arrow" />
            </Link>
          </div>
        </section>

        {/* Insights & Tips */}
        <section className="card" style={{ padding: '0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div className="card-header responsive-padding">
            <h3 style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px', color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Activity size={16} />
              Insights Operacionais
            </h3>
          </div>
          
          <div className="responsive-padding" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ 
              display: 'flex', gap: '16px', alignItems: 'flex-start', 
              padding: '20px', background: 'var(--main-bg)', 
              borderRadius: '16px', border: '1px solid var(--glass-border)' 
            }}>
              <div className="icon-box" style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'var(--white)', border: 'none', flexShrink: 0 }}>
                <CheckCircle size={22} color="var(--primary-neon)" />
              </div>
              <div>
                <p style={{ fontSize: '0.95rem', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '4px' }}>Confiabilidade Máxima</p>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: '500', lineHeight: '1.5' }}>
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

      {showReportModal && (
        <div className="modal-overlay" onClick={() => setShowReportModal(false)}>
          <div 
            className="modal-box reveal" 
            onClick={e => e.stopPropagation()} 
            style={{ 
              maxWidth: '900px', 
              width: '95%', 
              maxHeight: '90vh', 
              overflowY: 'auto',
              padding: '24px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '28px' }}>
               <div>
                 <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px' }}>Relatório de Distribuição</h3>
                 <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Configure e gere o PDF da escala semanal.</p>
               </div>
               <button onClick={() => setShowReportModal(false)} className="menu-toggle"><X size={20} /></button>
            </div>
            
            <div className="custom-scrollbar">
              <DeliverySchedule
                profile={profile}
                farm={farm}
                retiros={retiros}
                lots={enrichedLots}
                pastures={pastures}
              />
            </div>
          </div>
        </div>
      )}

      {showSettings && (
        <div className="modal-overlay" onClick={() => setShowSettings(false)}>
          <div className="modal-box reveal" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '28px' }}>
               <div>
                 <h3 style={{ fontSize: '1.2rem', marginBottom: '4px' }}>Configurações Logísticas</h3>
                 <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Ajuste os parâmetros da frota e embalagem.</p>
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