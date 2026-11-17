import React, { useState } from 'react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, CloudOff, AlertCircle, Users } from 'lucide-react';
import { TeamTable } from './TeamTable';
import { InviteSection } from './InviteSection';
import { useTeam } from '../hooks/useTeam';
import { usersService } from '../services/usersService';
import { mensagemDeErro } from '@/lib/acoesOnline';
import { AvisoDadosLocais } from '@/components/AvisoDadosLocais';
import type { Profile } from '@/types';

export const UsersPage: React.FC<{ profile: Profile | null }> = ({ profile }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { team, teamLoading, teamError, isOffline, isStale, refreshTeam, retiros, dadosDoAparelho, escopo } = useTeam(profile);
  const loading = teamLoading || !profile;

  const handleRoleUpdate = async (userId: string, newRole: Profile['role']) => {
    if (userId === profile?.id) { toast.error('Você não pode alterar seu próprio cargo.'); return; }
    try { await usersService.updateRole(userId, newRole); toast.success('Cargo atualizado!'); refreshTeam(); }
    catch (error) { toast.error(mensagemDeErro(error, 'Erro ao atualizar cargo.')); }
  };
  const handleRemoveMember = async (userId: string, _userName: string) => {
    if (userId === profile?.id) { toast.error('Você não pode se remover.'); return; }
    setIsSubmitting(true);
    try { await usersService.removeMember(userId); toast.success('Membro removido!'); refreshTeam(); }
    catch (error) { toast.error(mensagemDeErro(error, 'Erro ao remover membro.')); } finally { setIsSubmitting(false); }
  };
  const handleAddRetiro = async (profileId: string, retiroId: string) => {
    try { await usersService.addRetiro(profileId, retiroId); toast.success('Retiro vinculado!'); refreshTeam(); }
    catch (error) { toast.error(mensagemDeErro(error, 'Erro ao vincular retiro.')); }
  };
  const handleRemoveRetiro = async (profileId: string, retiroId: string) => {
    try { await usersService.removeRetiro(profileId, retiroId); toast.success('Vínculo removido!'); refreshTeam(); }
    catch (error) { toast.error(mensagemDeErro(error, 'Erro ao remover vínculo.')); }
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-[60vh] gap-4"><Skeleton className="w-8 h-8" /><span className="text-foreground font-bold">Sincronizando equipe...</span></div>;
  }
  if (teamError) {
    return <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4"><AlertCircle size={48} className="text-destructive mb-4" /><h2 className="text-foreground text-xl font-bold">Erro ao carregar equipe</h2><p className="text-muted-foreground mb-5">{teamError.message}</p><Button onClick={refreshTeam}>Tentar Novamente</Button></div>;
  }

  return (
    <div className="reveal space-y-6">
      <header className="page-header">
        <div className="responsive-header">
          <div>
            <h1 className="page-title flex items-center gap-2"><Users size={24} className="text-signal" /> Equipe</h1>
            <p className="page-subtitle">Gerencie acessos, cargos e permissões da fazenda.</p>
          </div>
          <div className="header-actions">
            <Badge variant="outline" className="px-4 py-2.5 font-extrabold text-sm flex items-center gap-2">
              <span className="text-signal">●</span> {team.length} autorizados
            </Badge>
            <Button onClick={() => { refreshTeam(); toast.success('Sincronizando...'); }}
              variant={isStale ? 'default' : 'secondary'} className="min-h-11 px-4 font-bold gap-2">
              <RefreshCw size={14} className={teamLoading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">{isStale ? 'Sincronizar' : 'Atualizar'}</span>
            </Button>
            {isOffline && <Badge variant="secondary" className="min-h-11 px-4 font-bold gap-2"><CloudOff size={14} /> Offline</Badge>}
          </div>
        </div>
      </header>

      {/* Aviso: equipe lida do banco do aparelho */}
      <AvisoDadosLocais escopo={escopo} visivel={dadosDoAparelho} />

      {team.length === 0 ? (
        <Card>
          <CardContent className="py-20 text-center">
            <AlertCircle size={64} className="text-border mx-auto mb-6" />
            <h3 className="text-foreground text-lg font-bold mb-2">Nenhum colaborador encontrado</h3>
            <p className="text-muted-foreground max-w-[400px] mx-auto leading-relaxed">Sua equipe parece estar vazia. Convide membros abaixo.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <TeamTable members={team} currentUserId={profile?.id} profile={profile} retiros={retiros}
              onRoleUpdate={handleRoleUpdate} onRemoveMember={handleRemoveMember}
              onAddRetiro={handleAddRetiro} onRemoveRetiro={handleRemoveRetiro} isSubmitting={isSubmitting} />
          </CardContent>
        </Card>
      )}

      <InviteSection profile={profile} />
    </div>
  );
};
