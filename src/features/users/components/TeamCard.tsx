import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RoleBadge, roleLabels } from './RoleBadge';
import { RetiroManager } from './RetiroManager';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { UserCircle, Trash2 } from 'lucide-react';
import type { Profile } from '@/types';

interface TeamCardProps {
  member: Profile;
  currentUserId: string | undefined;
  profile: Profile | null;
  retiros: any[];
  onRoleUpdate: (userId: string, role: Profile['role']) => void;
  onRemoveMember: (userId: string, userName: string) => void;
  onAddRetiro: (profileId: string, retiroId: string) => void;
  onRemoveRetiro: (profileId: string, retiroId: string) => void;
  isSubmitting: boolean;
}

export const TeamCard: React.FC<TeamCardProps> = ({
  member, currentUserId, profile, retiros,
  onRoleUpdate, onRemoveMember, onAddRetiro, onRemoveRetiro, isSubmitting
}) => {
  return (
    <Card className="bg-card border border rounded-none overflow-hidden">
      <CardContent className="p-4 space-y-4">
        {/* Colaborador */}
        <div className="space-y-1">
          <p className="text-[0.65rem] font-extrabold text-muted-foreground uppercase tracking-[0.06em] mb-2.5">
            Colaborador
          </p>
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 bg-signal/10 border border-border flex items-center justify-center shrink-0">
              <UserCircle size={24} className="text-card-foreground" />
            </div>
            <div>
              <p className="font-extrabold text-card-foreground text-base truncate max-w-full">
                {member.full_name} {member.id === currentUserId ? '(Você)' : ''}
              </p>
              <p className="text-[0.75rem] text-muted-foreground font-semibold">
                {new Date(member.created_at).toLocaleDateString('pt-BR')}
              </p>
            </div>
          </div>
        </div>

        {/* Cargo */}
        <div className="space-y-1">
          <p className="text-[0.65rem] font-extrabold text-muted-foreground uppercase tracking-[0.06em] mb-2.5">
            Cargo e acesso
          </p>
          {member.id === currentUserId ? (
            <RoleBadge role={member.role} isCurrentUser />
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full h-[44px] text-[0.85rem] font-bold text-card-foreground bg-card border border hover:bg-secondary rounded-none">
                  <RoleBadge role={member.role} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-card border border rounded-none">
                {Object.entries(roleLabels).map(([val, label]) => (
                  <DropdownMenuItem
                    key={val}
                    className="text-card-foreground hover:bg-secondary cursor-pointer"
                    onClick={() => onRoleUpdate(member.id, val as Profile['role'])}
                  >
                    <div className="w-2 h-2 rounded-none mr-2" style={{ backgroundColor: 'var(--signal)' }} />
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {member.role === 'foreman' && (
            <RetiroManager
              memberId={member.id}
              retiroCapatazes={(member as any).retiro_capatazes}
              retiros={retiros}
              isAdmin={profile?.role === 'admin'}
              onAddRetiro={onAddRetiro}
              onRemoveRetiro={onRemoveRetiro}
            />
          )}
        </div>

        {/* Status */}
        <div className="space-y-1">
          <p className="text-[0.65rem] font-extrabold text-muted-foreground uppercase tracking-[0.06em] mb-2.5">
            Status
          </p>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-none bg-signal" />
            <span className="text-[0.75rem] text-signal font-extrabold">ATIVO</span>
          </div>
        </div>

        {/* Gerenciar */}
        {member.id !== currentUserId && (
          <div className="flex justify-end pt-2 border-t border">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="min-h-11 min-w-11 text-destructive hover:bg-destructive/10 rounded-lg"
                  title="Remover da fazenda"
                >
                  <Trash2 size={18} />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="bg-card border border rounded-none">
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-card-foreground text-lg font-bold">
                    Remover colaborador?
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-muted-foreground">
                    Deseja realmente remover <strong>{member.full_name}</strong> da equipe?
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="min-h-11 bg-transparent border border text-card-foreground rounded-none hover:bg-secondary">
                    Cancelar
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => onRemoveMember(member.id, member.full_name)}
                    disabled={isSubmitting}
                    className="min-h-11 bg-destructive text-primary-foreground rounded-none hover:bg-destructive"
                  >
                    {isSubmitting ? 'Removendo...' : 'Remover'}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
