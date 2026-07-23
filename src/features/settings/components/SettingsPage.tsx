import React, { useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import { Card, CardContent } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Button } from '../../../components/ui/button';
import { Map as MapIcon, Settings as SettingsIcon } from 'lucide-react';
import type { Profile } from '../../../types';

import { useSettings } from '../hooks/useSettings';
import { FarmSettingsForm } from './FarmSettingsForm';
import { ProfileInfo } from './ProfileInfo';

interface SettingsPageProps {
  profile: Profile | null;
  onProfileUpdate?: (profile: Profile) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ profile, onProfileUpdate }) => {
  const settings = useSettings({ profile, onProfileUpdate });
  const isAdmin = profile?.role === 'admin';

  // Auto-link invite (from Dashboard)
  useEffect(() => {
    const autoLinkIfInvited = async () => {
      const storedInvite = localStorage.getItem('pending_invite');
      if (profile && !profile.farm_id && storedInvite) {
        const { settingsService } = await import('../services/settingsService');
        const success = await settingsService.autoLinkInvite(profile.id, storedInvite);
        if (success) {
          window.location.reload();
        }
      }
    };
    autoLinkIfInvited();
  }, [profile]);

  // Onboarding: criar fazenda (quando profile.farm_id é null)
  if (!profile?.farm_id) {
    return (
      <div className="flex items-center justify-center min-h-[80vh] p-4">
        <Card className="max-w-md w-full text-center border-border/40 bg-card">
          <CardContent className="p-8">
            <div className="w-20 h-20 mx-auto mb-8 rounded-3xl bg-secondary flex items-center justify-center">
              <MapIcon size={40} className="text-signal" />
            </div>
            <h2 className="text-2xl font-black text-foreground mb-3 tracking-tight">Excelência Máxima</h2>
            <p className="text-muted-foreground mb-8 text-base leading-relaxed">
              Seja bem-vindo. Vamos configurar sua primeira unidade de produção tecnológica.
            </p>
            <div className="mb-8 text-left">
              <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2.5 block">
                NOME DA PROPRIEDADE
              </Label>
              <Input
                type="text"
                placeholder="Ex: Fazenda Horizonte Sustentável"
                value={settings.newFarmName}
                onChange={(e) => settings.setNewFarmName(e.target.value)}
                className="text-left"
              />
            </div>
            <Button
              onClick={settings.handleCreateFarm}
              disabled={settings.isSubmitting}
              className="w-full rounded-none font-bold py-5 text-sm"
            >
              {settings.isSubmitting ? 'PROCESSANDO...' : 'INICIAR GESTÃO ESTRATÉGICA'}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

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
    </div>
  );
};
