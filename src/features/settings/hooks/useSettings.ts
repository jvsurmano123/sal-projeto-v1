import { useState, useEffect } from 'react';
import { useOfflineData } from '../../../hooks/useOfflineData';
import { useEscopo } from '../../../hooks/useBancoLocal';
import { lerTabela } from '../../../lib/bancoLocal';
import { semEscopo } from '../../../lib/gestaoLocal';
import { toast } from 'sonner';
import { settingsService } from '../services/settingsService';
import { mensagemDeErro } from '@/lib/acoesOnline';
import type { Profile, Farm } from '../../../types';

interface UseSettingsOptions {
  profile: Profile | null;
  onProfileUpdate?: (profile: Profile) => void;
}

export function useSettings({ profile, onProfileUpdate }: UseSettingsOptions) {
  const farmId = profile?.farm_id ?? null;
  const escopo = useEscopo(profile);

  // Farm data: servidor online; servidor fora do ar ou offline → banco do aparelho.
  const {
    data: farms,
    loading: farmLoading,
    refresh: refreshFarm,
    origem: origemFazenda,
  } = useOfflineData<Farm>({
    key: `settings-farm-${farmId}`,
    tableName: 'farms',
    filter: (q) => q.eq('id', farmId),
    dependencies: [farmId, escopo],
    enabled: !!farmId,
    local: {
      escopo,
      ler: async (e) => (await lerTabela('farms', e)).filter((f) => f.id === farmId).map((f) => semEscopo(f) as Farm),
    },
  });

  const farm = farms[0] || null;

  // Edit states
  const [editBagWeight, setEditBagWeight] = useState(farm?.bag_weight_kg || 30);
  const [editVehicleCapacity, setEditVehicleCapacity] = useState(farm?.vehicle_capacity_kg || 1000);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync edit states with farm data
  useEffect(() => {
    if (farm) {
      setEditBagWeight(farm.bag_weight_kg || 30);
      setEditVehicleCapacity(farm.vehicle_capacity_kg || 1000);
    }
  }, [farm]);

  /**
   * Atualiza configurações da fazenda (bag_weight_kg, vehicle_capacity_kg).
   * Apenas admin pode atualizar.
   */
  const handleUpdateSettings = async () => {
    if (!farm) return;
    setIsSubmitting(true);
    try {
      await settingsService.updateFarmSettings(farm.id, {
        bag_weight_kg: editBagWeight,
        vehicle_capacity_kg: editVehicleCapacity,
      });
      toast.success('Configurações atualizadas!');
      await refreshFarm();
    } catch (err) {
      console.error(err);
      toast.error(mensagemDeErro(err, 'Erro ao atualizar configurações'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateProfile = async (fullName: string) => {
    if (!profile?.id) return;
    setIsSubmitting(true);
    try {
      await settingsService.updateProfile(profile.id, { full_name: fullName });
      const updated = { ...profile, full_name: fullName.trim() };
      onProfileUpdate?.(updated);
      toast.success('Perfil atualizado com sucesso!');
    } catch (err) {
      console.error(err);
      toast.error(mensagemDeErro(err, 'Erro ao atualizar perfil'));
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    farm,
    farmLoading,
    refreshFarm,
    /** Configurações lidas do banco do aparelho (servidor fora do ar ou offline). */
    dadosDoAparelho: origemFazenda === 'local',
    escopo,
    editBagWeight,
    setEditBagWeight,
    editVehicleCapacity,
    setEditVehicleCapacity,
    isSubmitting,
    handleUpdateSettings,
    handleUpdateProfile,
  };
}
