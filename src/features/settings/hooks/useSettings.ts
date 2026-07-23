import { useState, useEffect } from 'react';
import { useOfflineData } from '../../../hooks/useOfflineData';
import { toast } from 'sonner';
import { settingsService } from '../services/settingsService';
import type { Profile, Farm } from '../../../types';

interface UseSettingsOptions {
  profile: Profile | null;
  onProfileUpdate?: (profile: Profile) => void;
}

export function useSettings({ profile, onProfileUpdate }: UseSettingsOptions) {
  // Farm data
  const {
    data: farms,
    loading: farmLoading,
    refresh: refreshFarm,
  } = useOfflineData<Farm>({
    key: `settings-farm-${profile?.farm_id}`,
    tableName: 'farms',
    filter: (q) => q.eq('id', profile?.farm_id),
    dependencies: [profile?.farm_id],
    enabled: !!profile?.farm_id,
  });

  const farm = farms[0] || null;

  // Edit states
  const [editBagWeight, setEditBagWeight] = useState(farm?.bag_weight_kg || 30);
  const [editVehicleCapacity, setEditVehicleCapacity] = useState(farm?.vehicle_capacity_kg || 1000);
  const [newFarmName, setNewFarmName] = useState('');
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
      toast.error('Erro ao atualizar configurações');
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Cria uma nova fazenda (onboarding).
   * Usado quando profile.farm_id é null.
   */
  const handleCreateFarm = async () => {
    if (!profile?.id || !newFarmName.trim()) return;
    setIsSubmitting(true);
    try {
      await settingsService.createFarm(profile.id, newFarmName);
      toast.success('Fazenda criada com sucesso!');
      window.location.reload();
    } catch (err) {
      console.error(err);
      toast.error('Erro ao criar fazenda');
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
      toast.error('Erro ao atualizar perfil');
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    farm,
    farmLoading,
    refreshFarm,
    editBagWeight,
    setEditBagWeight,
    editVehicleCapacity,
    setEditVehicleCapacity,
    newFarmName,
    setNewFarmName,
    isSubmitting,
    handleUpdateSettings,
    handleCreateFarm,
    handleUpdateProfile,
  };
}
