import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Avatar, AvatarFallback } from '../../../components/ui/avatar';
import { Mail, Shield } from 'lucide-react';
import type { Profile } from '../../../types';

interface ProfileInfoProps {
  profile: Profile | null;
}

const roleLabels: Record<string, string> = {
  admin: 'Administrador',
  controller: 'Controlador',
  foreman: 'Capataz',
  cowboy: 'Vaqueiro',
  supplementer: 'Suplementador',
  viewer: 'Visualizador',
};

export const ProfileInfo: React.FC<ProfileInfoProps> = ({ profile }) => {
  if (!profile) return null;

  const initials = profile.full_name
    ? profile.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
    : 'U';

  return (
    <Card className="border-border/40 bg-card">
      <CardHeader>
        <CardTitle className="text-lg font-bold text-foreground">
          Informações do Perfil
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Dados da sua conta no sistema.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Avatar + Nome */}
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16 border-2 border-primary/20">
            <AvatarFallback className="bg-primary text-primary-foreground text-xl font-bold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div>
            <h3 className="text-lg font-bold text-foreground">{profile.full_name || 'Usuário'}</h3>
            <div className="flex items-center gap-2 mt-1">
              <Shield size={14} className="text-muted-foreground" />
              <Badge variant="secondary" className="font-bold text-xs">
                {roleLabels[profile.role] || profile.role}
              </Badge>
            </div>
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
      </CardContent>
    </Card>
  );
};
