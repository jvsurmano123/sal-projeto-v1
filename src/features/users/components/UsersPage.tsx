import React, { useState } from 'react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, CloudOff, AlertCircle } from 'lucide-react';
import { TeamTable } from './TeamTable';
import { TeamCard } from './TeamCard';
import { InviteSection } from './InviteSection';
import { useTeam } from '../hooks/useTeam';
import { usersService } from '../services/usersService';
import type { Profile } from '@/types';

interface UsersPageProps {
  profile: Profile | null;
}

export const UsersPage: React.FC<UsersPageProps> = ({ profile }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { team, teamLoading, teamError, isOffline, isStale, refreshTeam, retiros } = useTeam(profile);

  const loading = teamLoading || !profile;

  const handleRoleUpdate = async (userId: string, newRole: Profile['role']) => {
    if (userId === profile?.id) {
      toast.error('Você não pode alterar seu próprio cargo.');
      return;
    }
    try {
      await usersService.updateRole(userId, newRole);
      toast.success('Cargo atualizado com sucesso!');
      refreshTeam();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao atualizar cargo.');
    }
  };

  const handleRemoveMember = async (userId: string, _userName: string) => {
    if (userId === profile?.id) {
      toast.error('Você não pode se remover da equipe.');
      return;
    }
    setIsSubmitting(true);
    try {
      await usersService.removeMember(userId);
      toast.success('Membro removido com sucesso!');
      refreshTeam();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao remover membro.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddRetiro = async (profileId: string, retiroId: string) => {
    try {
      await usersService.addRetiro(profileId, retiroId);
      toast.success('Retiro vinculado com sucesso!');
      refreshTeam();
    } catch (error: any) {
      toast.error('Erro ao vincular retiro.');
    }
  };

  const handleRemoveRetiro = async (id: string) => {
    try {
      await usersService.removeRetiro(id);
      toast.success('Vínculo removido!');
      refreshTeam();
    } catch (error: any) {
      toast.error('Erro ao remover vínculo.');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <Skeleton className="w-8 h-8 rounded-full bg-[#1c1a16] animate-spin" />
        <span className="text-[#fafafa] font-bold">Sincronizando equipe...</span>
      </div>
    );
  }

  if (teamError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 text-center px-4">
        <AlertCircle size={48} className="text-[#f9423d] mb-4" />
        <h2 className="text-[#fafafa] text-xl font-bold">Erro ao carregar equipe</h2>
        <p className="text-[#9a9994] mb-5">{teamError.message || 'Erro desconhecido'}</p>
        <Button onClick={refreshTeam} className="bg-[#18181a] text-[#fafafa] rounded-[9999px] hover:bg-[#1c1a16]">
          Tentar Novamente
        </Button>
      </div>
    );
  }

  return (
    <div className="reveal">
      <header className="page-header">
        <div className="responsive-header">
          <div>
            <h1 className="page-title">Configurações de Equipe</h1>
            <p className="page-subtitle">Gerencie acessos, cargos e permissões da fazenda.</p>
          </div>
          <div className="header-actions">
            <Badge variant="outline" className="px-5 py-2.5 rounded-[16px] border border-[#ffffff29] bg-[#e8e2d3] text-[#fafafa] font-extrabold text-[0.9rem] flex items-center gap-2.5">
              <span className="text-[#c9e265]">●</span>
              {team.length} Autorizados
            </Badge>
          </div>
        </div>
      </header>

      <div className="mb-6 flex flex-wrap gap-4 items-center">
        <Button
          onClick={() => { refreshTeam(); toast.success('Sincronizando equipe...'); }}
          variant="outline"
          className={`h-[48px] px-5 rounded-[16px] border font-bold flex items-center gap-2 ${
            isStale 
              ? 'bg-[rgba(118,171,61,0.1)] border-[#c9e265] text-[#c9e265]' 
              : 'bg-[#13110e] border-[#ffffff29] text-[#fafafa]'
          }`}
        >
          <RefreshCw size={16} className={teamLoading ? 'animate-spin' : ''} />
          <span>{isStale ? 'Sincronizar' : 'Atualizar'}</span>
        </Button>

        {isOffline && (
          <Badge variant="outline" className="h-[48px] px-5 rounded-[16px] border border-[rgba(166,123,91,0.3)] bg-[rgba(166,123,91,0.1)] text-[#a67b5b] font-bold flex items-center gap-2">
            <CloudOff size={16} />
            <span>Modo Offline</span>
          </Badge>
        )}
      </div>

      {/* Desktop: DataTable */}
      <div className="hidden lg:block">
        <TeamTable
          members={team}
          currentUserId={profile?.id}
          profile={profile}
          retiros={retiros}
          onRoleUpdate={handleRoleUpdate}
          onRemoveMember={handleRemoveMember}
          onAddRetiro={handleAddRetiro}
          onRemoveRetiro={handleRemoveRetiro}
          isSubmitting={isSubmitting}
        />
      </div>

      {/* Mobile: Cards */}
      <div className="lg:hidden space-y-4">
        {team.map((member) => (
          <TeamCard
            key={member.id}
            member={member}
            currentUserId={profile?.id}
            profile={profile}
            retiros={retiros}
            onRoleUpdate={handleRoleUpdate}
            onRemoveMember={handleRemoveMember}
            onAddRetiro={handleAddRetiro}
            onRemoveRetiro={handleRemoveRetiro}
            isSubmitting={isSubmitting}
          />
        ))}
      </div>

      {team.length === 0 && (
        <div className="py-20 text-center">
          <AlertCircle size={64} className="text-[#ffffff29] mx-auto mb-6" />
          <h3 className="text-[#fafafa] text-lg font-bold mb-2">Nenhum colaborador encontrado</h3>
          <p className="text-[#9a9994] max-w-[400px] mx-auto text-[0.9rem] leading-relaxed">
            Sua equipe parece estar vazia. Verifique as políticas de RLS no Supabase.
          </p>
        </div>
      )}

      <InviteSection profile={profile} />
    </div>
  );
};
