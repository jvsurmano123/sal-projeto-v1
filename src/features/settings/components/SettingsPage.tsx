import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import { Settings as SettingsIcon } from 'lucide-react';
import type { Profile } from '../../../types';

import { useSettings } from '../hooks/useSettings';
import { AvisoDadosLocais } from '../../../components/AvisoDadosLocais';
import { AtualizacaoDoApp } from '../../../components/AtualizacaoDoApp';
import { FarmSettingsForm } from './FarmSettingsForm';
import { ProfileInfo } from './ProfileInfo';
import { EstadoOfflineDoApp } from '../../../components/EstadoOfflineDoApp';

interface SettingsPageProps {
  profile: Profile | null;
  onProfileUpdate?: (profile: Profile) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ profile, onProfileUpdate }) => {
  const settings = useSettings({ profile, onProfileUpdate });
  const isAdmin = profile?.role === 'admin';

  // Sem fazenda: o App mostra a tela "Criar fazenda / Tenho um convite" antes de chegar aqui.
  if (!profile?.farm_id) return null;

  // Settings page with Tabs
  return (
    <div className="max-w-3xl mx-auto">
      {/* Header */}
      <header className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-none bg-secondary flex items-center justify-center">
            <SettingsIcon size={20} className="text-signal" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-foreground">Configurações</h1>
            <p className="text-sm text-muted-foreground">Gerencie as configurações da fazenda e seu perfil.</p>
          </div>
        </div>
      </header>

      {/* Aviso: fazenda lida do banco do aparelho */}
      <AvisoDadosLocais escopo={settings.escopo} visivel={settings.dadosDoAparelho} className="mb-6" />

      {/* Estado do shell offline (service worker) */}
      <section aria-label="App offline" className="mb-6 border border-border bg-card p-4">
        <EstadoOfflineDoApp />
      </section>

      {/* Tabs: Fazenda (admin only) + Perfil */}
      <Tabs defaultValue={isAdmin ? 'fazenda' : 'perfil'} className="space-y-6">
        <TabsList className={isAdmin ? 'w-full grid grid-cols-2' : 'w-full'}>
          {isAdmin && (
            <TabsTrigger value="fazenda" className="font-bold text-sm">
              Fazenda
            </TabsTrigger>
          )}
          <TabsTrigger value="perfil" className="font-bold text-sm">
            Perfil
          </TabsTrigger>
        </TabsList>

        {isAdmin && (
          <TabsContent value="fazenda">
            <FarmSettingsForm
              farm={settings.farm}
              editBagWeight={settings.editBagWeight}
              setEditBagWeight={settings.setEditBagWeight}
              editVehicleCapacity={settings.editVehicleCapacity}
              setEditVehicleCapacity={settings.setEditVehicleCapacity}
              onSave={settings.handleUpdateSettings}
              isSubmitting={settings.isSubmitting}
            />
          </TabsContent>
        )}

        <TabsContent value="perfil">
          <ProfileInfo
            profile={profile}
            onUpdateProfile={settings.handleUpdateProfile}
            isSubmitting={settings.isSubmitting}
          />
        </TabsContent>
      </Tabs>

      <AtualizacaoDoApp />
    </div>
  );
};
