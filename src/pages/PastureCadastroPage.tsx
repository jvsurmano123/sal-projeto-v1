import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { Pasture, Profile, Retiro } from '../types';
import { Plus, MapPin, LandPlot, Gauge } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useOfflineData } from '../hooks/useOfflineData';

interface Props {
  profile: Profile | null;
}

const PastureCadastroPage: React.FC<Props> = ({ profile }) => {
  const [newPastureName, setNewPastureName] = useState('');
  const [newPastureRetiroId, setNewPastureRetiroId] = useState('');
  const [newPastureCapacity, setNewPastureCapacity] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { showToast } = useToast();

  const contextKey =
    profile?.role === 'foreman'
      ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}`
      : profile?.role || 'guest';

  const { refresh: refreshPastures } = useOfflineData<Pasture>({
    key: `pastures_${profile?.farm_id}_${contextKey}`,
    tableName: 'pastures',
    select: '*, retiros!inner(*)',
    filter: (q) => {
      let query = q.select('*, retiros!inner(*)').eq('retiros.farm_id', profile?.farm_id).order('name');
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('retiro_id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

  const {
    data: retiros,
    loading: retirosLoading,
    refresh: refreshRetiros,
  } = useOfflineData<Retiro>({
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
    enabled: !!profile?.farm_id,
  });

  const loading = retirosLoading || isSubmitting;

  const handleCreateManualPasture = async () => {
    if (!newPastureName || !newPastureRetiroId || !profile?.farm_id) return;
    setIsSubmitting(true);

    const { error } = await supabase.from('pastures').insert({
      name: newPastureName,
      retiro_id: newPastureRetiroId,
      capacity: Number(newPastureCapacity) || 0,
      geometry: null,
    });

    if (error) {
      showToast('Erro ao criar pasto: ' + error.message, 'error');
    } else {
      setNewPastureName('');
      setNewPastureRetiroId('');
      setNewPastureCapacity('');
      showToast('Pasto cadastrado manualmente.', 'success');
      await Promise.all([refreshPastures(), refreshRetiros()]);
    }
    setIsSubmitting(false);
  };

  if (retirosLoading && !retiros.length) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '40vh' }}>
        Carregando…
      </div>
    );
  }

  return (
    <div className="reveal page-container">
      <header className="page-header">
        <h1 className="page-title">Cadastro manual de pastos</h1>
        <p className="page-subtitle">Crie pastos sem geometria (sem polígono no mapa) vinculados a um retiro</p>
      </header>

      {retiros.length === 0 ? (
        <div className="card" style={{ maxWidth: 560, margin: '0 auto', padding: '24px', textAlign: 'center' }}>
          <p style={{ marginBottom: '16px', color: 'var(--text-secondary)' }}>
            Não há retiros cadastrados. Cadastre ao menos um retiro antes de criar pastos.
          </p>
          <Link to="/pastos/retiros" className="btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            Ir para cadastro de retiros
          </Link>
        </div>
      ) : (
        <section className="card card-hover pastures-manual-card" style={{ maxWidth: 560, margin: '0 auto' }}>
          <div className="card-header pastures-retiro-card-header">
            <h3 className="text-overline pastures-retiro-card-title" style={{ color: 'var(--support-green)' }}>
              CADASTRO MANUAL
            </h3>
          </div>
          <div className="pastures-manual-form">
            <label className="pastures-retiro-input-wrap">
              <span className="sr-only">Nome do pasto</span>
              <LandPlot size={20} className="pastures-retiro-input-icon" strokeWidth={2} aria-hidden />
              <input
                type="text"
                className="pastures-retiro-input"
                placeholder="Nome do pasto"
                value={newPastureName}
                onChange={(e) => setNewPastureName(e.target.value)}
                autoComplete="off"
              />
            </label>
            <label className="pastures-retiro-input-wrap pastures-select-wrap">
              <span className="sr-only">Retiro</span>
              <MapPin size={20} className="pastures-retiro-input-icon" strokeWidth={2} aria-hidden />
              <select
                className="pastures-retiro-input pastures-retiro-select"
                value={newPastureRetiroId}
                onChange={(e) => setNewPastureRetiroId(e.target.value)}
              >
                <option value="">Selecionar retiro...</option>
                {retiros.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="pastures-retiro-input-wrap">
              <span className="sr-only">Capacidade em UA (opcional)</span>
              <Gauge size={20} className="pastures-retiro-input-icon" strokeWidth={2} aria-hidden />
              <input
                type="number"
                className="pastures-retiro-input"
                placeholder="Cap. (UA) — opcional"
                min={0}
                step={1}
                value={newPastureCapacity}
                onChange={(e) => setNewPastureCapacity(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="btn-primary pastures-manual-submit-btn"
              onClick={handleCreateManualPasture}
              disabled={loading || !newPastureName || !newPastureRetiroId}
            >
              <Plus size={18} strokeWidth={2.2} aria-hidden />
              Cadastrar pasto
            </button>
          </div>
        </section>
      )}
    </div>
  );
};

export default PastureCadastroPage;
