import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Avatar, AvatarFallback } from '../../../components/ui/avatar';
import { Input } from '../../../components/ui/input';
import { Button } from '../../../components/ui/button';
import { Mail, Shield, Pencil, Database } from 'lucide-react';
import { hostDoSupabase } from '../../../lib/supabaseConfig';
import type { Profile } from '../../../types';

interface ProfileInfoProps {
  profile: Profile | null;
  onUpdateProfile: (fullName: string) => Promise<void>;
  isSubmitting: boolean;
}

const roleLabels: Record<string, string> = {
  admin: 'Administrador',
  controller: 'Controlador',
  foreman: 'Capataz',
  cowboy: 'Vaqueiro',
  supplementer: 'Suplementador',
  viewer: 'Visualizador',
};

export const ProfileInfo: React.FC<ProfileInfoProps> = ({ profile, onUpdateProfile, isSubmitting }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');

  if (!profile) return null;

  const initials = profile.full_name
    ? profile.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
    : 'U';

  const handleStartEdit = () => {
    setEditName(profile.full_name || '');
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditName('');
  };

  const handleSave = async () => {
    if (!editName.trim() || editName.trim().length < 2) return;
    try {
      await onUpdateProfile(editName.trim());
      setIsEditing(false);
    } catch {
      // Erro já tratado no hook
    }
  };

  return (
    <Card className="border-border/40 bg-card">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg font-bold text-foreground">
              Informações do Perfil
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Dados da sua conta no sistema.
            </p>
          </div>
          {!isEditing && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleStartEdit}
              className="font-bold text-xs rounded-none"
            >
              <Pencil size={14} className="mr-1.5" />
              EDITAR
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Avatar + Nome */}
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16 border-2 border-primary/20">
            <AvatarFallback className="bg-primary text-primary-foreground text-xl font-bold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            {isEditing ? (
              <div className="space-y-2">
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Seu nome completo"
                  className="font-semibold rounded-none"
                />
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={isSubmitting || !editName.trim() || editName.trim().length < 2}
                    className="font-bold text-xs rounded-none"
                  >
                    {isSubmitting ? 'SALVANDO...' : 'SALVAR'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCancel}
                    disabled={isSubmitting}
                    className="font-bold text-xs rounded-none"
                  >
                    CANCELAR
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <h3 className="text-lg font-bold text-foreground">{profile.full_name || 'Usuário'}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <Shield size={14} className="text-muted-foreground" />
                  <Badge variant="secondary" className="font-bold text-xs">
                    {roleLabels[profile.role] || profile.role}
                  </Badge>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Email */}
        {profile.email && (
          <div className="flex items-center gap-3 p-3 bg-background rounded-none border border-border/40">
            <Mail size={16} className="text-muted-foreground shrink-0" />
            <div>
              <p className="text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground">Email</p>
              <p className="text-sm font-semibold text-foreground">{profile.email}</p>
            </div>
          </div>
        )}

        {/* Role */}
        <div className="flex items-center gap-3 p-3 bg-background rounded-none border border-border/40">
          <Shield size={16} className="text-muted-foreground shrink-0" />
          <div>
            <p className="text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground">Função</p>
            <p className="text-sm font-semibold text-foreground">{roleLabels[profile.role] || profile.role}</p>
          </div>
        </div>

        {/* Projeto Supabase em uso: ajuda a perceber na hora se o app está no banco errado (issue #10) */}
        {hostDoSupabase(import.meta.env.VITE_SUPABASE_URL) && (
          <div className="flex items-center gap-3 p-3 bg-background rounded-none border border-border/40">
            <Database size={16} className="text-muted-foreground shrink-0" />
            <div>
              <p className="text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground">Conectado a</p>
              <p className="text-sm font-semibold text-foreground" data-testid="host-supabase">
                {hostDoSupabase(import.meta.env.VITE_SUPABASE_URL)}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
